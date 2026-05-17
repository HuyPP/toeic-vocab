import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const [totalWords, reviewToday, accuracy, streak] = await Promise.all([
      pool.query(
        'SELECT COUNT(*)::int as count FROM user_words WHERE user_id = $1',
        [req.userId]
      ),
      pool.query(
        `SELECT COUNT(*)::int as count FROM user_words
         WHERE user_id = $1 AND next_review_date <= NOW()`,
        [req.userId]
      ),
      pool.query(
        `SELECT 
          SUM(correct_count)::int as correct,
          SUM(wrong_count)::int as wrong
         FROM user_words WHERE user_id = $1`,
        [req.userId]
      ),
      // Streak: count consecutive days with at least one review
      pool.query(
        `SELECT COUNT(DISTINCT DATE(next_review_date - INTERVAL '1 day'))::int as streak
         FROM user_words
         WHERE user_id = $1 AND correct_count > 0`,
        [req.userId]
      ),
    ]);

    const correct = accuracy.rows[0].correct || 0;
    const wrong = accuracy.rows[0].wrong || 0;
    const total = correct + wrong;
    const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0;

    res.json({
      total_words: totalWords.rows[0].count,
      review_today: reviewToday.rows[0].count,
      accuracy: accuracyPct,
      streak: streak.rows[0].streak || 0,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
