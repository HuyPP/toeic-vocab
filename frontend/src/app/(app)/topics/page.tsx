'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { Topic, Word } from '@/types';
import WordCard from '@/components/WordCard';
import { BookOpen, ChevronRight, BookmarkPlus, ArrowLeft } from 'lucide-react';
import clsx from 'clsx';

const colorMap: Record<string, string> = {
  blue:    'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300',
  green:   'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300',
  purple:  'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300',
  orange:  'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300',
  cyan:    'bg-cyan-50 dark:bg-cyan-900/20 border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300',
  indigo:  'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300',
  red:     'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300',
  emerald: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300',
};

const badgeMap: Record<string, string> = {
  blue:    'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
  green:   'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  purple:  'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300',
  orange:  'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  cyan:    'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300',
  indigo:  'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300',
  red:     'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  emerald: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300',
};

export default function TopicsPage() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selected, setSelected] = useState<Topic | null>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(true);
  const [loadingWords, setLoadingWords] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [savedAll, setSavedAll] = useState(false);

  useEffect(() => {
    api.get('/topics').then((res) => {
      setTopics(res.data);
      setLoadingTopics(false);
    });
  }, []);

  const openTopic = async (topic: Topic) => {
    setSelected(topic);
    setWords([]);
    setSavedAll(false);
    setLoadingWords(true);
    const res = await api.get(`/topics/${topic.id}/words`);
    setWords(res.data);
    setLoadingWords(false);
  };

  const saveAll = async () => {
    if (!selected || savingAll) return;
    setSavingAll(true);
    await api.post(`/topics/${selected.id}/save-all`);
    setSavingAll(false);
    setSavedAll(true);
    setWords((prev) => prev.map((w) => ({ ...w, is_saved: true })));
  };

  if (loadingTopics) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  }

  // Topic detail view
  if (selected) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setSelected(null)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-2xl">{selected.icon}</span>
            <div>
              <h1 className="text-xl font-bold">{selected.name}</h1>
              {selected.description && <p className="text-sm text-gray-500 dark:text-gray-400">{selected.description}</p>}
            </div>
          </div>
          <button
            onClick={saveAll}
            disabled={savingAll || savedAll}
            className={clsx(
              'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors border',
              savedAll
                ? 'border-green-300 bg-green-50 dark:bg-green-900/20 text-green-600'
                : 'border-gray-200 dark:border-gray-700 hover:border-blue-400 hover:text-blue-600'
            )}
          >
            <BookmarkPlus size={16} />
            {savingAll ? 'Saving...' : savedAll ? 'All Saved!' : 'Save All'}
          </button>
        </div>

        <div className={clsx('rounded-xl px-4 py-2 text-sm border', colorMap[selected.color] || colorMap.blue)}>
          {selected.word_count} words in this topic
        </div>

        {loadingWords ? (
          <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>
        ) : words.length === 0 ? (
          <div className="card text-center py-12 text-gray-400">No words yet in this topic.</div>
        ) : (
          <div className="space-y-4">
            {words.map((word) => <WordCard key={word.id} word={word} />)}
          </div>
        )}
      </div>
    );
  }

  // Topic list view
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">TOEIC Topics</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
          Curated vocabulary lists organized by topic — managed by our team
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {topics.map((topic) => (
          <button
            key={topic.id}
            onClick={() => openTopic(topic)}
            className={clsx(
              'card text-left hover:shadow-md transition-all hover:-translate-y-0.5 border-2 group',
              colorMap[topic.color] || colorMap.blue
            )}
          >
            <div className="flex items-start justify-between">
              <span className="text-3xl">{topic.icon}</span>
              <ChevronRight size={18} className="opacity-40 group-hover:opacity-100 transition-opacity mt-1" />
            </div>
            <h3 className="font-semibold mt-3 text-gray-900 dark:text-white">{topic.name}</h3>
            {topic.description && (
              <p className="text-xs mt-1 opacity-70 line-clamp-2">{topic.description}</p>
            )}
            <div className="mt-3">
              <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', badgeMap[topic.color] || badgeMap.blue)}>
                {topic.word_count} words
              </span>
            </div>
          </button>
        ))}
      </div>

      {topics.length === 0 && (
        <div className="card text-center py-16 text-gray-400">
          <BookOpen size={48} className="mx-auto mb-3 opacity-20" />
          <p>No topics available yet.</p>
        </div>
      )}
    </div>
  );
}
