import https from 'https';

export function httpGet(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const options = { headers: { 'User-Agent': 'Mozilla/5.0' } };
    https.get(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve(res.statusCode === 200 ? data : null));
    }).on('error', () => resolve(null));
  });
}

export async function googleTranslate(text: string, sl: string, tl: string): Promise<string> {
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

export async function translateToVietnamese(text: string): Promise<string> {
  if (!text.trim()) return '';
  return googleTranslate(text, 'en', 'vi');
}

export async function translateToEnglish(text: string): Promise<string> {
  if (!text.trim()) return '';
  return googleTranslate(text, 'vi', 'en');
}

export interface WordData {
  ipa?: string;
  part_of_speech?: string;
  meaning_en?: string;
  meaning_vi?: string;
  example?: string;
  audio_url?: string;
}

export async function fetchWordData(word: string): Promise<WordData | null> {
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

    const textToTranslate = word.length <= 6 ? word : meaning_en;
    const meaning_vi = await translateToVietnamese(textToTranslate);

    return { ipa, part_of_speech, meaning_en, meaning_vi, example, audio_url };
  } catch {
    return null;
  }
}
