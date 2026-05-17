import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

function shuffle<T>(arr: T[]): T[] {
  return arr.sort(() => Math.random() - 0.5);
}

router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { folder_id, type = 'word_to_meaning', limit = '10' } = req.query as {
    folder_id?: string;
    type?: string;
    limit?: string;
  };

  try {
    // Get words for quiz
    let wordsQuery: string;
    let params: (string | undefined)[];

    if (folder_id) {
      wordsQuery = `
        SELECT w.* FROM words w
        JOIN folder_words fw ON w.id = fw.word_id
        WHERE fw.folder_id = $1
        ORDER BY RANDOM()
        LIMIT $2`;
      params = [folder_id, limit];
    } else {
      wordsQuery = `
        SELECT w.* FROM words w
        JOIN user_words uw ON w.id = uw.word_id
        WHERE uw.user_id = $1
        ORDER BY RANDOM()
        LIMIT $2`;
      params = [req.userId, limit];
    }

    const wordsResult = await pool.query(wordsQuery, params);
    const words = wordsResult.rows;

    if (words.length < 2) {
      res.status(400).json({ error: 'Not enough words for quiz. Add at least 2 words.' });
      return;
    }

    // Get all words for wrong answer options
    const allWordsResult = await pool.query(
      `SELECT w.* FROM words w
       JOIN user_words uw ON w.id = uw.word_id
       WHERE uw.user_id = $1`,
      [req.userId]
    );
    const allWords = allWordsResult.rows;

    const questions = words.map((word) => {
      const wrongOptions = shuffle(
        allWords.filter((w) => w.id !== word.id)
      ).slice(0, 3);

      const correctAnswer = type === 'word_to_meaning' ? word.meaning_en : word.word;
      const wrongAnswers = wrongOptions.map((w) =>
        type === 'word_to_meaning' ? w.meaning_en : w.word
      );

      const options = shuffle([correctAnswer, ...wrongAnswers]);

      return {
        word_id: word.id,
        question: type === 'word_to_meaning' ? word.word : word.meaning_en,
        correct_answer: correctAnswer,
        options,
        type,
      };
    });

    res.json(questions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
