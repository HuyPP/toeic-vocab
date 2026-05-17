import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { fetchWordData } from '../utils/dictionary';

const router = Router();

// ─── PUBLIC ──────────────────────────────────────────────────────────────────

// GET /topics — list all published topics with word count
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT t.*, COUNT(tw.word_id)::int as word_count
       FROM topics t
       LEFT JOIN topic_words tw ON t.id = tw.topic_id
       WHERE t.is_published = true
       GROUP BY t.id
       ORDER BY t.order_index ASC, t.name ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /topics/:id/words — get words in a topic
router.get('/:id/words', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT w.*,
        tw.order_index,
        CASE WHEN uw.user_id IS NOT NULL THEN true ELSE false END as is_saved
       FROM topic_words tw
       JOIN words w ON tw.word_id = w.id
       LEFT JOIN user_words uw ON w.id = uw.word_id AND uw.user_id = $2
       WHERE tw.topic_id = $1
       ORDER BY tw.order_index ASC, w.word ASC`,
      [req.params.id, req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /topics/:id/save-all — save all words in topic to user vocab
router.post('/:id/save-all', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const words = await pool.query(
      'SELECT word_id FROM topic_words WHERE topic_id = $1',
      [req.params.id]
    );
    for (const row of words.rows) {
      await pool.query(
        'INSERT INTO user_words (user_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [req.userId, row.word_id]
      );
    }
    res.json({ saved: words.rows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── ADMIN ONLY ───────────────────────────────────────────────────────────────

// GET /topics/admin/all — all topics including unpublished
router.get('/admin/all', authenticate, requireAdmin, async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT t.*, COUNT(tw.word_id)::int as word_count
       FROM topics t
       LEFT JOIN topic_words tw ON t.id = tw.topic_id
       GROUP BY t.id
       ORDER BY t.order_index ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /topics — create topic
router.post('/', authenticate, requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, description, icon, color, order_index } = req.body;
  if (!name) { res.status(400).json({ error: 'name required' }); return; }
  try {
    const result = await pool.query(
      `INSERT INTO topics (name, description, icon, color, order_index, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name, description, icon || '📚', color || 'blue', order_index || 0, req.userId]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /topics/:id — update topic
router.patch('/:id', authenticate, requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, description, icon, color, order_index, is_published } = req.body;
  try {
    const result = await pool.query(
      `UPDATE topics SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        icon = COALESCE($3, icon),
        color = COALESCE($4, color),
        order_index = COALESCE($5, order_index),
        is_published = COALESCE($6, is_published),
        updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [name, description, icon, color, order_index, is_published, req.params.id]
    );
    if (result.rows.length === 0) { res.status(404).json({ error: 'Not found' }); return; }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /topics/:id
router.delete('/:id', authenticate, requireAdmin, async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query('DELETE FROM topics WHERE id = $1', [_req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /topics/:id/words — add word to topic (by word string, auto-fetch if needed)
router.post('/:id/words', authenticate, requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { word, word_id } = req.body;
  if (!word && !word_id) { res.status(400).json({ error: 'word or word_id required' }); return; }

  try {
    let wId = word_id;

    if (!wId && word) {
      const term = word.trim().toLowerCase();
      // Check DB
      const existing = await pool.query('SELECT id FROM words WHERE LOWER(word) = $1', [term]);
      if (existing.rows.length > 0) {
        wId = existing.rows[0].id;
      } else {
        // Fetch from dictionary API
        const data = await fetchWordData(term);
        if (!data?.meaning_en) {
          res.status(404).json({ error: `Word "${term}" not found in dictionary` });
          return;
        }
        const inserted = await pool.query(
          `INSERT INTO words (word, ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,
          [term, data.ipa, data.part_of_speech, data.meaning_en, data.meaning_vi, data.example, data.audio_url]
        );
        wId = inserted.rows[0]?.id;
        if (!wId) {
          const re = await pool.query('SELECT id FROM words WHERE LOWER(word) = $1', [term]);
          wId = re.rows[0]?.id;
        }
      }
    }

    if (!wId) { res.status(404).json({ error: 'Word not found' }); return; }

    await pool.query(
      'INSERT INTO topic_words (topic_id, word_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [req.params.id, wId]
    );

    const wordRow = await pool.query('SELECT * FROM words WHERE id = $1', [wId]);
    res.status(201).json(wordRow.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /topics/:id/words/bulk — add multiple words at once
router.post('/:id/words/bulk', authenticate, requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { words } = req.body as { words: string[] };
  if (!words?.length) { res.status(400).json({ error: 'words array required' }); return; }

  const results = { imported: 0, failed: 0, words: [] as string[] };

  for (const w of words) {
    const term = w.trim().toLowerCase();
    if (!term) continue;
    try {
      let existing = await pool.query('SELECT id FROM words WHERE LOWER(word) = $1', [term]);
      let wId = existing.rows[0]?.id;

      if (!wId) {
        const data = await fetchWordData(term);
        if (!data?.meaning_en) { results.failed++; continue; }
        const ins = await pool.query(
          `INSERT INTO words (word, ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,
          [term, data.ipa, data.part_of_speech, data.meaning_en, data.meaning_vi, data.example, data.audio_url]
        );
        wId = ins.rows[0]?.id;
        if (!wId) {
          const re = await pool.query('SELECT id FROM words WHERE LOWER(word) = $1', [term]);
          wId = re.rows[0]?.id;
        }
      }

      if (!wId) { results.failed++; continue; }
      await pool.query(
        'INSERT INTO topic_words (topic_id, word_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [req.params.id, wId]
      );
      results.imported++;
      results.words.push(term);
      await new Promise(r => setTimeout(r, 300));
    } catch {
      results.failed++;
    }
  }

  res.json(results);
});

// DELETE /topics/:id/words/:wordId
router.delete('/:id/words/:wordId', authenticate, requireAdmin, async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query(
      'DELETE FROM topic_words WHERE topic_id = $1 AND word_id = $2',
      [_req.params.id, _req.params.wordId]
    );
    res.json({ message: 'Removed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
