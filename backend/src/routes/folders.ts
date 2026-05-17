import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Create folder
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { name } = req.body;
  if (!name) {
    res.status(400).json({ error: 'name required' });
    return;
  }

  try {
    const result = await pool.query(
      'INSERT INTO folders (user_id, name) VALUES ($1, $2) RETURNING *',
      [req.userId, name]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all folders with word count
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT f.*, COUNT(fw.word_id)::int as word_count
       FROM folders f
       LEFT JOIN folder_words fw ON f.id = fw.folder_id
       WHERE f.user_id = $1
       GROUP BY f.id
       ORDER BY f.created_at DESC`,
      [req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Rename folder
router.patch('/:id', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { name } = req.body;
  if (!name) {
    res.status(400).json({ error: 'name required' });
    return;
  }

  try {
    const result = await pool.query(
      'UPDATE folders SET name = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
      [name, req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Folder not found' });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete folder
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query(
      'DELETE FROM folders WHERE id = $1 AND user_id = $2',
      [req.params.id, req.userId]
    );
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get words in folder
router.get('/:id/words', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT w.*, uw.familiarity_level, uw.correct_count, uw.wrong_count
       FROM folder_words fw
       JOIN words w ON fw.word_id = w.id
       LEFT JOIN user_words uw ON w.id = uw.word_id AND uw.user_id = $2
       WHERE fw.folder_id = $1`,
      [req.params.id, req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add word to folder
router.post('/:id/words', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { word_id } = req.body;
  if (!word_id) {
    res.status(400).json({ error: 'word_id required' });
    return;
  }

  try {
    // Verify folder belongs to user
    const folder = await pool.query(
      'SELECT id FROM folders WHERE id = $1 AND user_id = $2',
      [req.params.id, req.userId]
    );
    if (folder.rows.length === 0) {
      res.status(404).json({ error: 'Folder not found' });
      return;
    }

    await pool.query(
      'INSERT INTO folder_words (folder_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.params.id, word_id]
    );

    // Also add to user_words if not already there
    await pool.query(
      `INSERT INTO user_words (user_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [req.userId, word_id]
    );

    res.status(201).json({ message: 'Added' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove word from folder
router.delete('/:id/words/:wordId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query(
      'DELETE FROM folder_words WHERE folder_id = $1 AND word_id = $2',
      [req.params.id, req.params.wordId]
    );
    res.json({ message: 'Removed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
