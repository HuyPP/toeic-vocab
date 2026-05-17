'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { UserWord } from '@/types';
import { RotateCcw, CheckCircle } from 'lucide-react';

export default function FlashcardsPage() {
  const [cards, setCards] = useState<UserWord[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get('/review').then((res) => {
      setCards(res.data);
      setLoading(false);
    });
  }, []);

  const current = cards[index];

  const handleDifficulty = async (difficulty: 'easy' | 'medium' | 'hard') => {
    if (!current || submitting) return;
    setSubmitting(true);
    try {
      await api.post('/review/result', { word_id: current.word_id, difficulty });
      if (index + 1 >= cards.length) {
        setDone(true);
      } else {
        setIndex((i) => i + 1);
        setFlipped(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="max-w-lg mx-auto text-center py-20">
        <CheckCircle size={48} className="mx-auto text-green-500 mb-4" />
        <h2 className="text-xl font-bold">All caught up!</h2>
        <p className="text-gray-500 dark:text-gray-400 mt-2">No words due for review right now. Come back later.</p>
      </div>
    );
  }

  if (done) {
    return (
      <div className="max-w-lg mx-auto text-center py-20">
        <CheckCircle size={48} className="mx-auto text-green-500 mb-4" />
        <h2 className="text-xl font-bold">Session complete!</h2>
        <p className="text-gray-500 dark:text-gray-400 mt-2">You reviewed {cards.length} words.</p>
        <button className="btn-primary mt-6" onClick={() => { setIndex(0); setFlipped(false); setDone(false); }}>
          Review Again
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Flashcards</h1>
        <span className="text-sm text-gray-500 dark:text-gray-400">{index + 1} / {cards.length}</span>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
        <div
          className="bg-blue-600 h-2 rounded-full transition-all"
          style={{ width: `${((index) / cards.length) * 100}%` }}
        />
      </div>

      {/* Flashcard */}
      <div
        className="cursor-pointer select-none"
        onClick={() => setFlipped((f) => !f)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setFlipped((f) => !f)}
        aria-label="Flip card"
      >
        <div className={`card min-h-64 flex flex-col items-center justify-center text-center transition-all duration-300 ${flipped ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}>
          {!flipped ? (
            <div>
              <p className="text-3xl font-bold text-gray-900 dark:text-white">{current.word}</p>
              {current.ipa && <p className="text-gray-500 dark:text-gray-400 mt-2">{current.ipa}</p>}
              {current.part_of_speech && (
                <span className="mt-2 inline-block bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full">
                  {current.part_of_speech}
                </span>
              )}
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-6">Tap to reveal meaning</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xl font-semibold text-gray-900 dark:text-white">{current.meaning_en}</p>
              {current.meaning_vi && <p className="text-gray-500 dark:text-gray-400">{current.meaning_vi}</p>}
              {current.example && (
                <p className="text-sm text-gray-600 dark:text-gray-400 italic border-l-2 border-blue-300 pl-3 text-left">
                  {current.example}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {flipped && (
        <div className="flex gap-3">
          <button
            onClick={() => handleDifficulty('hard')}
            disabled={submitting}
            className="flex-1 py-3 rounded-xl font-medium bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors disabled:opacity-50"
          >
            Hard
            <span className="block text-xs font-normal opacity-70">Review tomorrow</span>
          </button>
          <button
            onClick={() => handleDifficulty('medium')}
            disabled={submitting}
            className="flex-1 py-3 rounded-xl font-medium bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-200 dark:hover:bg-yellow-900/50 transition-colors disabled:opacity-50"
          >
            Medium
            <span className="block text-xs font-normal opacity-70">Review in 3 days</span>
          </button>
          <button
            onClick={() => handleDifficulty('easy')}
            disabled={submitting}
            className="flex-1 py-3 rounded-xl font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors disabled:opacity-50"
          >
            Easy
            <span className="block text-xs font-normal opacity-70">Review in 7 days</span>
          </button>
        </div>
      )}

      {!flipped && (
        <div className="flex justify-center">
          <button
            onClick={() => setFlipped(true)}
            className="btn-primary flex items-center gap-2"
          >
            <RotateCcw size={16} /> Reveal Answer
          </button>
        </div>
      )}
    </div>
  );
}
