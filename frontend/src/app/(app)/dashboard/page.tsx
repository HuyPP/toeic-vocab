'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { DashboardStats } from '@/types';
import { BookOpen, CalendarCheck, Target, Flame } from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard').then((res) => {
      setStats(res.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const statCards = [
    { label: 'Words Learned', value: stats?.total_words ?? 0, icon: BookOpen, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' },
    { label: 'Review Today', value: stats?.review_today ?? 0, icon: CalendarCheck, color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20' },
    { label: 'Accuracy', value: `${stats?.accuracy ?? 0}%`, icon: Target, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' },
    { label: 'Day Streak', value: stats?.streak ?? 0, icon: Flame, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Your learning progress at a glance</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="card flex items-center gap-4">
            <div className={`${bg} p-3 rounded-xl`}>
              <Icon size={24} className={color} />
            </div>
            <div>
              <p className="text-2xl font-bold">{value}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {stats && stats.review_today > 0 && (
          <div className="card border-l-4 border-orange-400">
            <h3 className="font-semibold text-orange-600 dark:text-orange-400">Time to Review</h3>
            <p className="text-gray-600 dark:text-gray-400 mt-1 text-sm">
              You have {stats.review_today} word{stats.review_today !== 1 ? 's' : ''} due for review today.
            </p>
            <Link href="/flashcards" className="btn-primary inline-block mt-3 text-sm">
              Start Review
            </Link>
          </div>
        )}

        <div className="card">
          <h3 className="font-semibold">Quick Actions</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/dictionary" className="btn-secondary text-sm">Search Words</Link>
            <Link href="/quiz" className="btn-secondary text-sm">Take Quiz</Link>
            <Link href="/folders" className="btn-secondary text-sm">My Folders</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
