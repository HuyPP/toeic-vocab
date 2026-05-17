'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { Topic, Word } from '@/types';
import {
  Plus, Trash2, Pencil, X, Check, Eye, EyeOff,
  ChevronDown, ChevronUp, Loader2, BookOpen
} from 'lucide-react';
import clsx from 'clsx';

const COLORS = ['blue','green','purple','orange','cyan','indigo','red','emerald'];
const ICONS  = ['📚','💼','💰','👥','📈','✈️','💻','🏥','🌿','🎓','📝','🔬','⚖️','🏦','🛒','🍽️'];

export default function AdminPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [topicWords, setTopicWords] = useState<Word[]>([]);
  const [loadingWords, setLoadingWords] = useState(false);

  // New topic form
  const [showNewTopic, setShowNewTopic] = useState(false);
  const [newTopic, setNewTopic] = useState({ name: '', description: '', icon: '📚', color: 'blue', order_index: 0 });
  const [savingTopic, setSavingTopic] = useState(false);

  // Edit topic
  const [editingTopic, setEditingTopic] = useState<string | null>(null);
  const [editData, setEditData] = useState({ name: '', description: '', icon: '', color: '', order_index: 0 });

  // Add words
  const [wordInput, setWordInput] = useState('');
  const [addingWords, setAddingWords] = useState(false);
  const [addResult, setAddResult] = useState('');

  useEffect(() => {
    if (!isLoading && user?.role !== 'admin') {
      router.push('/dashboard');
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (user?.role === 'admin') loadTopics();
  }, [user]);

  const loadTopics = async () => {
    const res = await api.get('/topics/admin/all');
    setTopics(res.data);
  };

  const openTopic = async (topic: Topic) => {
    setSelectedTopic(topic);
    setTopicWords([]);
    setAddResult('');
    setWordInput('');
    setLoadingWords(true);
    const res = await api.get(`/topics/${topic.id}/words`);
    setTopicWords(res.data);
    setLoadingWords(false);
  };

  const createTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTopic(true);
    await api.post('/topics', newTopic);
    setNewTopic({ name: '', description: '', icon: '📚', color: 'blue', order_index: 0 });
    setShowNewTopic(false);
    setSavingTopic(false);
    loadTopics();
  };

  const startEdit = (topic: Topic) => {
    setEditingTopic(topic.id);
    setEditData({ name: topic.name, description: topic.description || '', icon: topic.icon, color: topic.color, order_index: topic.order_index });
  };

  const saveEdit = async (id: string) => {
    await api.patch(`/topics/${id}`, editData);
    setEditingTopic(null);
    loadTopics();
    if (selectedTopic?.id === id) setSelectedTopic((prev) => prev ? { ...prev, ...editData } : null);
  };

  const togglePublish = async (topic: Topic) => {
    await api.patch(`/topics/${topic.id}`, { is_published: !topic.is_published });
    loadTopics();
  };

  const deleteTopic = async (id: string) => {
    if (!confirm('Delete this topic and all its word associations?')) return;
    await api.delete(`/topics/${id}`);
    if (selectedTopic?.id === id) setSelectedTopic(null);
    loadTopics();
  };

  const addWords = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTopic || !wordInput.trim()) return;
    setAddingWords(true);
    setAddResult('');

    const words = wordInput.split(/[\n,;]+/).map((w) => w.trim().toLowerCase()).filter(Boolean);

    try {
      const res = await api.post(`/topics/${selectedTopic.id}/words/bulk`, { words });
      setAddResult(`✓ ${res.data.imported} imported, ${res.data.failed} failed`);
      setWordInput('');
      // Reload words
      const wordsRes = await api.get(`/topics/${selectedTopic.id}/words`);
      setTopicWords(wordsRes.data);
      loadTopics();
    } catch {
      setAddResult('Error adding words');
    }
    setAddingWords(false);
  };

  const removeWord = async (wordId: string) => {
    if (!selectedTopic) return;
    await api.delete(`/topics/${selectedTopic.id}/words/${wordId}`);
    setTopicWords((prev) => prev.filter((w) => w.id !== wordId));
    loadTopics();
  };

  if (isLoading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  if (user?.role !== 'admin') return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Admin Panel</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Manage TOEIC topics and vocabulary</p>
        </div>
        <button onClick={() => setShowNewTopic(true)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Topic
        </button>
      </div>

      {/* New topic form */}
      {showNewTopic && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Create New Topic</h2>
            <button onClick={() => setShowNewTopic(false)}><X size={18} className="text-gray-400" /></button>
          </div>
          <form onSubmit={createTopic} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Name *</label>
                <input className="input" value={newTopic.name} onChange={(e) => setNewTopic({ ...newTopic, name: e.target.value })} required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Order</label>
                <input type="number" className="input" value={newTopic.order_index} onChange={(e) => setNewTopic({ ...newTopic, order_index: +e.target.value })} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <input className="input" value={newTopic.description} onChange={(e) => setNewTopic({ ...newTopic, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-2">Icon</label>
                <div className="flex flex-wrap gap-2">
                  {ICONS.map((ic) => (
                    <button key={ic} type="button" onClick={() => setNewTopic({ ...newTopic, icon: ic })}
                      className={clsx('text-xl p-1 rounded-lg border-2 transition-colors', newTopic.icon === ic ? 'border-blue-500' : 'border-transparent hover:border-gray-300')}>
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Color</label>
                <div className="flex flex-wrap gap-2">
                  {COLORS.map((c) => (
                    <button key={c} type="button" onClick={() => setNewTopic({ ...newTopic, color: c })}
                      className={clsx('w-7 h-7 rounded-full border-2 transition-all', `bg-${c}-400`, newTopic.color === c ? 'border-gray-800 dark:border-white scale-110' : 'border-transparent')}>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" className="btn-secondary" onClick={() => setShowNewTopic(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={savingTopic}>
                {savingTopic ? 'Creating...' : 'Create Topic'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Topic list */}
        <div className="lg:col-span-2 space-y-2">
          <h2 className="font-semibold text-sm text-gray-500 dark:text-gray-400 uppercase tracking-wide">Topics ({topics.length})</h2>
          {topics.map((topic) => (
            <div key={topic.id}
              className={clsx('card p-3 cursor-pointer transition-all hover:shadow-md', selectedTopic?.id === topic.id && 'ring-2 ring-blue-500')}
              onClick={() => openTopic(topic)}
            >
              {editingTopic === topic.id ? (
                <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                  <input className="input text-sm py-1" value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} />
                  <input className="input text-sm py-1" value={editData.description} onChange={(e) => setEditData({ ...editData, description: e.target.value })} placeholder="Description" />
                  <div className="flex gap-1 flex-wrap">
                    {ICONS.map((ic) => (
                      <button key={ic} type="button" onClick={() => setEditData({ ...editData, icon: ic })}
                        className={clsx('text-lg p-0.5 rounded border', editData.icon === ic ? 'border-blue-500' : 'border-transparent')}>
                        {ic}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setEditingTopic(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
                    <button onClick={() => saveEdit(topic.id)} className="text-green-600"><Check size={16} /></button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xl shrink-0">{topic.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-sm truncate">{topic.name}</span>
                      {!topic.is_published && <span className="text-xs text-gray-400">(hidden)</span>}
                    </div>
                    <span className="text-xs text-gray-400">{topic.word_count} words</span>
                  </div>
                  <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => togglePublish(topic)} className="p-1 text-gray-400 hover:text-blue-500" title={topic.is_published ? 'Hide' : 'Publish'}>
                      {topic.is_published ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button onClick={() => startEdit(topic)} className="p-1 text-gray-400 hover:text-blue-500"><Pencil size={14} /></button>
                    <button onClick={() => deleteTopic(topic.id)} className="p-1 text-gray-400 hover:text-red-500"><Trash2 size={14} /></button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Topic words */}
        <div className="lg:col-span-3 space-y-4">
          {selectedTopic ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-2xl">{selectedTopic.icon}</span>
                <h2 className="font-semibold">{selectedTopic.name}</h2>
                <span className="text-sm text-gray-400">— {topicWords.length} words</span>
              </div>

              {/* Add words form */}
              <div className="card">
                <h3 className="font-medium text-sm mb-3">Add Words</h3>
                <form onSubmit={addWords} className="space-y-2">
                  <textarea
                    className="input text-sm font-mono min-h-20 resize-y"
                    placeholder="accomplish&#10;negotiate&#10;collaborate&#10;&#10;or: word1, word2, word3"
                    value={wordInput}
                    onChange={(e) => setWordInput(e.target.value)}
                  />
                  {addResult && (
                    <p className={clsx('text-sm', addResult.startsWith('✓') ? 'text-green-600' : 'text-red-500')}>{addResult}</p>
                  )}
                  <button type="submit" className="btn-primary text-sm py-1.5 flex items-center gap-2" disabled={addingWords || !wordInput.trim()}>
                    {addingWords ? <><Loader2 size={14} className="animate-spin" /> Adding...</> : <><Plus size={14} /> Add Words</>}
                  </button>
                </form>
              </div>

              {/* Word list */}
              {loadingWords ? (
                <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" /></div>
              ) : topicWords.length === 0 ? (
                <div className="card text-center py-8 text-gray-400 text-sm">No words yet. Add some above.</div>
              ) : (
                <div className="space-y-2">
                  {topicWords.map((word) => (
                    <div key={word.id} className="card p-3 flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{word.word}</span>
                          {word.ipa && <span className="text-xs text-blue-500 font-mono">{word.ipa}</span>}
                          {word.part_of_speech && (
                            <span className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">{word.part_of_speech}</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 truncate">{word.meaning_en}</p>
                        {word.meaning_vi && <p className="text-xs text-gray-400 truncate">{word.meaning_vi}</p>}
                      </div>
                      <button onClick={() => removeWord(word.id)} className="text-gray-300 hover:text-red-500 transition-colors shrink-0">
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="card text-center py-16 text-gray-400">
              <BookOpen size={40} className="mx-auto mb-3 opacity-20" />
              <p>Select a topic to manage its words</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
