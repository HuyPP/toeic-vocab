import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Add word to user's vocabulary
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { word_id } = req.body;
  if (!word_id) {
    res.status(400).json({ error: 'word_id required' });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO user_words (user_id, word_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, word_id) DO NOTHING
       RETURNING *`,
      [req.userId, word_id]
    );
    res.status(201).json(result.rows[0] || { message: 'Already saved' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all user words
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT uw.*, w.word, w.ipa, w.part_of_speech, w.meaning_en, w.meaning_vi, w.example, w.audio_url
       FROM user_words uw
       JOIN words w ON uw.word_id = w.id
       WHERE uw.user_id = $1
       ORDER BY uw.created_at DESC`,
      [req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove word from user's vocabulary
router.delete('/:wordId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query(
      'DELETE FROM user_words WHERE user_id = $1 AND word_id = $2',
      [req.userId, req.params.wordId]
    );
    res.json({ message: 'Removed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
