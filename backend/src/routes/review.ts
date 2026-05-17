import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

const REVIEW_INTERVALS: Record<string, number> = {
  hard: 1,
  medium: 3,
  easy: 7,
};

// Get words due for review
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT uw.*, w.word, w.ipa, w.part_of_speech, w.meaning_en, w.meaning_vi, w.example, w.audio_url
       FROM user_words uw
       JOIN words w ON uw.word_id = w.id
       WHERE uw.user_id = $1 AND uw.next_review_date <= NOW()
       ORDER BY uw.next_review_date ASC`,
      [req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Submit review result
router.post('/result', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { word_id, difficulty } = req.body as { word_id: string; difficulty: 'easy' | 'medium' | 'hard' };

  if (!word_id || !difficulty || !REVIEW_INTERVALS[difficulty]) {
    res.status(400).json({ error: 'word_id and difficulty (easy/medium/hard) required' });
    return;
  }

  const days = REVIEW_INTERVALS[difficulty];
  const isCorrect = difficulty !== 'hard';

  try {
    const result = await pool.query(
      `UPDATE user_words
       SET familiarity_level = $1,
           next_review_date = NOW() + INTERVAL '${days} days',
           correct_count = correct_count + $2,
           wrong_count = wrong_count + $3
       WHERE user_id = $4 AND word_id = $5
       RETURNING *`,
      [difficulty, isCorrect ? 1 : 0, isCorrect ? 0 : 1, req.userId, word_id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Word not found in your vocabulary' });
      return;
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
