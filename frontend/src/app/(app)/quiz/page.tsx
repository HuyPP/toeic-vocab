'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { QuizQuestion, Folder } from '@/types';
import { CheckCircle, XCircle, Trophy } from 'lucide-react';
import clsx from 'clsx';

export default function QuizPage() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState('');
  const [quizType, setQuizType] = useState('word_to_meaning');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/folders').then((res) => setFolders(res.data));
  }, []);

  const startQuiz = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ type: quizType, limit: '10' });
      if (selectedFolder) params.set('folder_id', selectedFolder);
      const res = await api.get(`/quiz?${params}`);
      setQuestions(res.data);
      setIndex(0);
      setScore(0);
      setSelected(null);
      setDone(false);
      setStarted(true);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Failed to load quiz');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (answer: string) => {
    if (selected) return;
    setSelected(answer);
    if (answer === questions[index].correct_answer) {
      setScore((s) => s + 1);
    }
  };

  const next = () => {
    if (index + 1 >= questions.length) {
      setDone(true);
    } else {
      setIndex((i) => i + 1);
      setSelected(null);
    }
  };

  const current = questions[index];

  if (!started) {
    return (
      <div className="max-w-md mx-auto space-y-6">
        <h1 className="text-2xl font-bold">Quiz</h1>

        <div className="card space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Folder (optional)</label>
            <select
              className="input"
              value={selectedFolder}
              onChange={(e) => setSelectedFolder(e.target.value)}
            >
              <option value="">All my words</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name} ({f.word_count} words)</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Quiz Type</label>
            <div className="flex gap-2">
              <button
                onClick={() => setQuizType('word_to_meaning')}
                className={clsx('flex-1 py-2 rounded-lg text-sm font-medium border transition-colors', quizType === 'word_to_meaning' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800')}
              >
                Word → Meaning
              </button>
              <button
                onClick={() => setQuizType('meaning_to_word')}
                className={clsx('flex-1 py-2 rounded-lg text-sm font-medium border transition-colors', quizType === 'meaning_to_word' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800')}
              >
                Meaning → Word
              </button>
            </div>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button onClick={startQuiz} className="btn-primary w-full" disabled={loading}>
            {loading ? 'Loading...' : 'Start Quiz'}
          </button>
        </div>
      </div>
    );
  }

  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="max-w-md mx-auto text-center py-12 space-y-4">
        <Trophy size={56} className="mx-auto text-yellow-500" />
        <h2 className="text-2xl font-bold">Quiz Complete!</h2>
        <p className="text-4xl font-bold text-blue-600">{score}/{questions.length}</p>
        <p className="text-gray-500 dark:text-gray-400">{pct}% accuracy</p>
        <div className="flex gap-3 justify-center mt-6">
          <button onClick={() => setStarted(false)} className="btn-secondary">New Quiz</button>
          <button onClick={startQuiz} className="btn-primary">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Quiz</h1>
        <span className="text-sm text-gray-500 dark:text-gray-400">{index + 1} / {questions.length}</span>
      </div>

      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
        <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${(index / questions.length) * 100}%` }} />
      </div>

      <div className="card">
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
          {current.type === 'word_to_meaning' ? 'What does this word mean?' : 'Which word matches this meaning?'}
        </p>
        <p className="text-2xl font-bold text-gray-900 dark:text-white">{current.question}</p>
      </div>

      <div className="space-y-3">
        {current.options.map((option) => {
          let style = 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800';
          if (selected) {
            if (option === current.correct_answer) style = 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400';
            else if (option === selected) style = 'border-red-500 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400';
          }

          return (
            <button
              key={option}
              onClick={() => handleAnswer(option)}
              disabled={!!selected}
              className={clsx('w-full text-left p-4 rounded-xl border-2 transition-colors flex items-center justify-between', style)}
            >
              <span>{option}</span>
              {selected && option === current.correct_answer && <CheckCircle size={18} className="text-green-500 shrink-0" />}
              {selected && option === selected && option !== current.correct_answer && <XCircle size={18} className="text-red-500 shrink-0" />}
            </button>
          );
        })}
      </div>

      {selected && (
        <button onClick={next} className="btn-primary w-full">
          {index + 1 >= questions.length ? 'See Results' : 'Next Question'}
        </button>
      )}
    </div>
  );
}
