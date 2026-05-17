export interface Word {
  id: string;
  word: string;
  ipa?: string;
  part_of_speech?: string;
  meaning_en: string;
  meaning_vi?: string;
  example?: string;
  audio_url?: string;
  is_saved?: boolean;
  translated_from?: string; // original VI query that was translated to find this word
}

export interface UserWord extends Word {
  user_id: string;
  word_id: string;
  familiarity_level: 'new' | 'hard' | 'medium' | 'easy';
  next_review_date: string;
  correct_count: number;
  wrong_count: number;
  created_at: string;
}

export interface Folder {
  id: string;
  user_id: string;
  name: string;
  word_count: number;
  created_at: string;
}

export interface QuizQuestion {
  word_id: string;
  question: string;
  correct_answer: string;
  options: string[];
  type: string;
}

export interface DashboardStats {
  total_words: number;
  review_today: number;
  accuracy: number;
  streak: number;
}

export interface User {
  id: string;
  email: string;
  role?: 'user' | 'admin';
}

export interface Topic {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color: string;
  order_index: number;
  is_published: boolean;
  word_count: number;
  created_at: string;
}
