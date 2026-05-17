import { Router, Response } from 'express';
import multer from 'multer';
import { parse } from 'csv-parse';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.post('/', authenticate, upload.single('file'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { folder_id } = req.body;

  if (!req.file) {
    res.status(400).json({ error: 'CSV file required' });
    return;
  }

  try {
    const records: string[][] = await new Promise((resolve, reject) => {
      parse(req.file!.buffer, { skip_empty_lines: true, trim: true }, (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });

    // Skip header row if present
    const rows = records[0]?.[0]?.toLowerCase() === 'word' ? records.slice(1) : records;

    let imported = 0;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      for (const row of rows) {
        const [word, meaning_en, example, meaning_vi, ipa, part_of_speech] = row;
        if (!word || !meaning_en) continue;

        // Upsert word
        const wordResult = await client.query(
          `INSERT INTO words (word, meaning_en, meaning_vi, example, ipa, part_of_speech)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [word.trim(), meaning_en.trim(), meaning_vi?.trim(), example?.trim(), ipa?.trim(), part_of_speech?.trim()]
        );

        let wordId = wordResult.rows[0]?.id;
        if (!wordId) {
          const existing = await client.query('SELECT id FROM words WHERE word = $1', [word.trim()]);
          wordId = existing.rows[0]?.id;
        }

        if (!wordId) continue;

        // Add to user_words
        await client.query(
          `INSERT INTO user_words (user_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [req.userId, wordId]
        );

        // Add to folder if specified
        if (folder_id) {
          await client.query(
            `INSERT INTO folder_words (folder_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [folder_id, wordId]
          );
        }

        imported++;
      }

      await client.query('COMMIT');
      res.json({ imported, total: rows.length });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to import CSV' });
  }
});

export default router;
