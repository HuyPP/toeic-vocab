import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import https from 'https';

const router = Router();

function httpGet(url: string, headers?: Record<string, string>): Promise<string | null> {
  return new Promise((resolve) => {
    const options = { headers: { 'User-Agent': 'Mozilla/5.0', ...headers } };
    https.get(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve(res.statusCode === 200 ? data : null));
    }).on('error', () => resolve(null));
  });
}

// Google Translate — supports any language pair
async function googleTranslate(text: string, sl: string, tl: string): Promise<string> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;
    const data = await httpGet(url);
    if (!data) return '';
    const json = JSON.parse(data);
    const parts: string[] = [];
    if (Array.isArray(json[0])) {
      for (const chunk of json[0]) {
        if (chunk[0]) parts.push(chunk[0]);
      }
    }
    return parts.join('').trim();
  } catch {
    return '';
  }
}

// MyMemory fallback for EN→VI
async function translateWithMyMemory(text: string, langpair = 'en|vi'): Promise<string> {
  try {
    const data = await httpGet(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langpair}`
    );
    if (!data) return '';
    const json = JSON.parse(data);
    const result: string = json?.responseData?.translatedText || '';
    if (result.toLowerCase().includes('mymemory') || result.toLowerCase().includes('quota')) return '';
    return result;
  } catch {
    return '';
  }
}

async function translateToVietnamese(text: string): Promise<string> {
  if (!text.trim()) return '';
  const g = await googleTranslate(text, 'en', 'vi');
  if (g) return g;
  return translateWithMyMemory(text, 'en|vi');
}

// VI → EN: translate Vietnamese query to English word
async function translateToEnglish(text: string): Promise<string> {
  if (!text.trim()) return '';
  const g = await googleTranslate(text, 'vi', 'en');
  if (g) return g;
  return translateWithMyMemory(text, 'vi|en');
}

// Fetch from Free Dictionary API
async function fetchFromDictionaryAPI(word: string): Promise<{
  ipa?: string;
  part_of_speech?: string;
  meaning_en?: string;
  meaning_vi?: string;
  example?: string;
  audio_url?: string;
} | null> {
  try {
    const data = await httpGet(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if (!data) return null;

    const json = JSON.parse(data);
    const entry = json[0];
    if (!entry) return null;

    const phonetic = entry.phonetics?.find((p: { text?: string }) => p.text) || {};
    const ipa: string = phonetic.text || entry.phonetic || '';
    const audioEntry = entry.phonetics?.find((p: { audio?: string }) => p.audio);
    const audio_url: string = audioEntry?.audio || '';
    const meaningObj = entry.meanings?.[0];
    const part_of_speech: string = meaningObj?.partOfSpeech || '';
    const defObj = meaningObj?.definitions?.[0];
    const meaning_en: string = defObj?.definition || '';
    const example: string = defObj?.example || '';

    // For short words (≤ 6 chars), translate the word itself for a cleaner VI meaning.
    // For longer words, translate the full definition.
    const textToTranslate = word.length <= 6 ? word : meaning_en;
    const meaning_vi = await translateToVietnamese(textToTranslate);

    return { ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url };
  } catch {
    return null;
  }
}

// Search words — checks DB first, then falls back to Dictionary API
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { query, lang = 'en' } = req.query as { query: string; lang?: string };
  if (!query || !query.trim()) {
    res.status(400).json({ error: 'Query parameter required' });
    return;
  }

  const originalTerm = query.trim();

  try {
    // VI→EN: translate the Vietnamese query to English first
    let term = originalTerm.toLowerCase();
    let translatedFrom: string | undefined;

    if (lang === 'vi') {
      const englishWord = await translateToEnglish(originalTerm);
      if (!englishWord) { res.json([]); return; }
      translatedFrom = originalTerm;
      term = englishWord.toLowerCase().trim();
    }

    // 1. Check local DB
    const dbResult = await pool.query(
      `SELECT w.*,
        CASE WHEN uw.user_id IS NOT NULL THEN true ELSE false END as is_saved
       FROM words w
       LEFT JOIN user_words uw ON w.id = uw.word_id AND uw.user_id = $2
       WHERE LOWER(w.word) LIKE LOWER($1)
       ORDER BY w.word LIMIT 20`,
      [`%${term}%`, req.userId]
    );

    if (dbResult.rows.length > 0) {
      res.json(dbResult.rows.map((r) => ({ ...r, translated_from: translatedFrom })));
      return;
    }

    // 2. Fetch from Dictionary API
    const apiData = await fetchFromDictionaryAPI(term);
    if (!apiData || !apiData.meaning_en) {
      res.json([]);
      return;
    }

    // 3. Save to DB
    const insertResult = await pool.query(
      `INSERT INTO words (word, ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [term, apiData.ipa, apiData.part_of_speech, apiData.meaning_en, apiData.meaning_vi, apiData.example, apiData.audio_url]
    );

    let wordRow = insertResult.rows[0];
    if (!wordRow) {
      const existing = await pool.query('SELECT * FROM words WHERE LOWER(word) = $1', [term]);
      wordRow = existing.rows[0];
    }
    if (!wordRow) { res.json([]); return; }

    const saved = await pool.query(
      'SELECT 1 FROM user_words WHERE user_id = $1 AND word_id = $2',
      [req.userId, wordRow.id]
    );

    res.json([{ ...wordRow, is_saved: saved.rows.length > 0, translated_from: translatedFrom }]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single word by ID
router.get('/:id', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT w.*,
        CASE WHEN uw.user_id IS NOT NULL THEN true ELSE false END as is_saved
       FROM words w
       LEFT JOIN user_words uw ON w.id = uw.word_id AND uw.user_id = $2
       WHERE w.id = $1`,
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Word not found' });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add custom word (for words not found in the API)
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { word, ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url } = req.body;
  if (!word || !meaning_en) {
    res.status(400).json({ error: 'word and meaning_en are required' });
    return;
  }
  try {
    const result = await pool.query(
      `INSERT INTO words (word, ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [word.trim().toLowerCase(), ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
