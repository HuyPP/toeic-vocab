'use client';

import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { Word } from '@/types';
import WordCard from '@/components/WordCard';
import { Search, X, Clock, Plus, ArrowLeftRight } from 'lucide-react';
import clsx from 'clsx';

const HISTORY_KEY = 'dict_history';
const MAX_HISTORY = 8;
type Lang = 'en' | 'vi';

export default function DictionaryPage() {
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [results, setResults] = useState<Word[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [history, setHistory] = useState<{ term: string; lang: Lang }[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newWord, setNewWord] = useState({ ipa: '', part_of_speech: '', meaning_en: '', meaning_vi: '', example: '' });
  const [addLoading, setAddLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = localStorage.getItem(HISTORY_KEY);
    if (stored) setHistory(JSON.parse(stored));
  }, []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (historyRef.current && !historyRef.current.contains(e.target as Node)) {
        setShowHistory(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const saveHistory = (term: string, l: Lang) => {
    const updated = [{ term, lang: l }, ...history.filter((h) => h.term !== term)].slice(0, MAX_HISTORY);
    setHistory(updated);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  };

  const doSearch = async (term: string, searchLang: Lang) => {
    if (!term.trim()) return;
    setQuery(term);
    setLang(searchLang);
    setLoading(true);
    setSearched(true);
    setShowHistory(false);
    setShowAddForm(false);
    setResults([]);
    try {
      const res = await api.get(`/dictionary?query=${encodeURIComponent(term.trim())}&lang=${searchLang}`);
      setResults(res.data);
      if (res.data.length > 0) saveHistory(term.trim(), searchLang);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSearch(query, lang);
  };

  const switchLang = () => {
    const next: Lang = lang === 'en' ? 'vi' : 'en';
    setLang(next);
    setQuery('');
    setResults([]);
    setSearched(false);
    inputRef.current?.focus();
  };

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddLoading(true);
    try {
      const res = await api.post('/dictionary', { ...newWord, word: query.trim() });
      await api.post('/user-words', { word_id: res.data.id });
      setResults([{ ...res.data, is_saved: true }]);
      setShowAddForm(false);
    } catch (err) {
      console.error(err);
    } finally {
      setAddLoading(false);
    }
  };

  const placeholder = lang === 'en' ? 'Search English word...' : 'Nhập từ tiếng Việt...';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dictionary</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
          English ↔ Vietnamese — definitions, IPA, audio
        </p>
      </div>

      {/* Direction toggle + search */}
      <div className="space-y-3">
        {/* Language direction bar */}
        <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 rounded-xl p-1">
          <div className={clsx(
            'flex-1 text-center py-1.5 rounded-lg text-sm font-medium transition-colors',
            lang === 'en' ? 'bg-white dark:bg-gray-900 shadow-sm text-blue-600' : 'text-gray-500 dark:text-gray-400'
          )}>
            🇬🇧 English → Vietnamese
          </div>
          <button
            onClick={switchLang}
            className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors text-gray-500"
            aria-label="Switch direction"
          >
            <ArrowLeftRight size={16} />
          </button>
          <div className={clsx(
            'flex-1 text-center py-1.5 rounded-lg text-sm font-medium transition-colors',
            lang === 'vi' ? 'bg-white dark:bg-gray-900 shadow-sm text-red-500' : 'text-gray-500 dark:text-gray-400'
          )}>
            🇻🇳 Tiếng Việt → English
          </div>
        </div>

        {/* Search input */}
        <div className="relative" ref={historyRef}>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                className="input pl-10 pr-10"
                placeholder={placeholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => history.length > 0 && setShowHistory(true)}
                autoFocus
                autoComplete="off"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setResults([]); setSearched(false); inputRef.current?.focus(); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label="Clear"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <button
              type="submit"
              className={clsx('px-5 rounded-lg font-medium text-white transition-colors disabled:opacity-50', lang === 'vi' ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-600 hover:bg-blue-700')}
              disabled={loading || !query.trim()}
            >
              {loading
                ? <span className="flex items-center gap-2"><span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /></span>
                : 'Search'}
            </button>
          </form>

          {/* History dropdown */}
          {showHistory && history.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-30 py-1 overflow-hidden">
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-xs text-gray-400 font-medium flex items-center gap-1"><Clock size={12} /> Recent</span>
                <button onClick={clearHistory} className="text-xs text-gray-400 hover:text-red-500 transition-colors">Clear</button>
              </div>
              {history.map((h, i) => (
                <button
                  key={i}
                  onClick={() => doSearch(h.term, h.lang)}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 transition-colors"
                >
                  <span className="text-xs">{h.lang === 'en' ? '🇬🇧' : '🇻🇳'}</span>
                  {h.term}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center py-14 gap-3">
          <div className={clsx('animate-spin rounded-full h-10 w-10 border-b-2', lang === 'vi' ? 'border-red-500' : 'border-blue-600')} />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {lang === 'vi' ? `Đang dịch "${query}"...` : `Looking up "${query}"...`}
          </p>
          {lang === 'vi' && (
            <p className="text-xs text-gray-400 dark:text-gray-600">Translating Vietnamese → English → looking up definition</p>
          )}
        </div>
      )}

      {/* Not found */}
      {!loading && searched && results.length === 0 && !showAddForm && (
        <div className="card text-center py-10">
          <div className="text-4xl mb-3">🔍</div>
          <p className="font-medium text-gray-700 dark:text-gray-300">
            {lang === 'vi' ? `Không tìm thấy kết quả cho "${query}"` : `No result for "${query}"`}
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1 mb-4">
            {lang === 'en' ? "This word wasn't found. Add it manually." : 'Không tìm thấy từ tương ứng.'}
          </p>
          {lang === 'en' && (
            <button onClick={() => setShowAddForm(true)} className="btn-primary inline-flex items-center gap-2">
              <Plus size={16} /> Add Custom Word
            </button>
          )}
        </div>
      )}

      {/* Manual add form (EN only) */}
      {showAddForm && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Add &quot;{query}&quot; manually</h2>
            <button onClick={() => setShowAddForm(false)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
          </div>
          <form onSubmit={handleAddWord} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">IPA</label>
                <input className="input" value={newWord.ipa} onChange={(e) => setNewWord({ ...newWord, ipa: e.target.value })} placeholder="/wɜːrd/" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Part of Speech</label>
                <input className="input" value={newWord.part_of_speech} onChange={(e) => setNewWord({ ...newWord, part_of_speech: e.target.value })} placeholder="noun, verb..." />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Meaning (EN) *</label>
              <input className="input" value={newWord.meaning_en} onChange={(e) => setNewWord({ ...newWord, meaning_en: e.target.value })} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Meaning (VI)</label>
              <input className="input" value={newWord.meaning_vi} onChange={(e) => setNewWord({ ...newWord, meaning_vi: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Example sentence</label>
              <input className="input" value={newWord.example} onChange={(e) => setNewWord({ ...newWord, example: e.target.value })} />
            </div>
            <div className="flex gap-2 justify-end pt-1">
              <button type="button" className="btn-secondary" onClick={() => setShowAddForm(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={addLoading}>
                {addLoading ? 'Adding...' : 'Add & Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Results */}
      {!loading && results.length > 0 && (
        <div className="space-y-4">
          {results[0]?.translated_from && (
            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800 rounded-lg px-3 py-2">
              <span>🇻🇳</span>
              <span>
                Showing results for <span className="font-medium text-gray-700 dark:text-gray-300">&quot;{results[0].translated_from}&quot;</span>
                {' '}→ <span className="font-medium text-blue-600">&quot;{results[0].word}&quot;</span>
              </span>
            </div>
          )}
          {results.map((word) => (
            <WordCard key={word.id} word={word} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!searched && (
        <div className="text-center py-20 text-gray-400 dark:text-gray-600 select-none">
          <div className="text-5xl mb-4 opacity-60">
            {lang === 'en' ? '🇬🇧' : '🇻🇳'}
          </div>
          <p className="font-medium text-gray-500 dark:text-gray-400">
            {lang === 'en' ? 'Search any English word' : 'Nhập từ tiếng Việt để tìm kiếm'}
          </p>
          <p className="text-sm mt-1">
            {lang === 'en'
              ? 'Get definitions, IPA, Vietnamese meaning and audio'
              : 'Tìm nghĩa tiếng Anh, phiên âm và ví dụ'}
          </p>
          {history.length > 0 && (
            <div className="mt-6">
              <p className="text-xs text-gray-400 mb-2 flex items-center justify-center gap-1"><Clock size={12} /> Recent</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {history.map((h, i) => (
                  <button
                    key={i}
                    onClick={() => doSearch(h.term, h.lang)}
                    className="px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-sm text-gray-600 dark:text-gray-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 transition-colors flex items-center gap-1"
                  >
                    <span className="text-xs">{h.lang === 'en' ? '🇬🇧' : '🇻🇳'}</span>
                    {h.term}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
