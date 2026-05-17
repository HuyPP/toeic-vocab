import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { fetchWordData } from '../utils/dictionary';

const router = Router();

// POST /import-words
// Body: { words: string[], folder_id?: string }
// Returns: SSE stream with progress updates
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { words, folder_id } = req.body as { words: string[]; folder_id?: string };

  if (!words || !Array.isArray(words) || words.length === 0) {
    res.status(400).json({ error: 'words array required' });
    return;
  }

  const wordList = words
    .map((w: string) => w.trim().toLowerCase())
    .filter((w: string) => w.length > 0)
    .slice(0, 100); // max 100 words per import

  // Use SSE for real-time progress
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  send({ type: 'start', total: wordList.length });

  let imported = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < wordList.length; i++) {
    const word = wordList[i];

    try {
      // Check if word already in DB
      const existing = await pool.query(
        'SELECT id FROM words WHERE LOWER(word) = $1',
        [word]
      );

      let wordId: string;

      if (existing.rows.length > 0) {
        wordId = existing.rows[0].id;
        send({ type: 'progress', index: i + 1, total: wordList.length, word, status: 'exists' });
      } else {
        // Fetch from dictionary API
        const data = await fetchWordData(word);

        if (!data || !data.meaning_en) {
          send({ type: 'progress', index: i + 1, total: wordList.length, word, status: 'not_found' });
          failed++;
          continue;
        }

        const result = await pool.query(
          `INSERT INTO words (word, ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [word, data.ipa, data.part_of_speech, data.meaning_en, data.meaning_vi, data.example, data.audio_url]
        );

        wordId = result.rows[0]?.id;
        if (!wordId) {
          const refetch = await pool.query('SELECT id FROM words WHERE LOWER(word) = $1', [word]);
          wordId = refetch.rows[0]?.id;
        }

        send({
          type: 'progress',
          index: i + 1,
          total: wordList.length,
          word,
          status: 'imported',
          ipa: data.ipa,
          meaning_en: data.meaning_en,
          meaning_vi: data.meaning_vi,
        });
      }

      if (!wordId!) {
        failed++;
        continue;
      }

      // Add to user_words
      await pool.query(
        `INSERT INTO user_words (user_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [req.userId, wordId]
      );

      // Add to folder
      if (folder_id) {
        // Verify folder belongs to user
        const folder = await pool.query(
          'SELECT id FROM folders WHERE id = $1 AND user_id = $2',
          [folder_id, req.userId]
        );
        if (folder.rows.length > 0) {
          await pool.query(
            `INSERT INTO folder_words (folder_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [folder_id, wordId]
          );
        }
      }

      imported++;
    } catch (err) {
      console.error(`Error importing word "${word}":`, err);
      send({ type: 'progress', index: i + 1, total: wordList.length, word, status: 'error' });
      failed++;
    }

    // Small delay to avoid rate limiting on dictionary API
    await new Promise((r) => setTimeout(r, 300));
  }

  send({ type: 'done', imported, skipped, failed, total: wordList.length });
  res.end();
});

export default router;
