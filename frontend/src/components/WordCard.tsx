'use client';

import { Word, Folder } from '@/types';
import { Volume2, BookmarkPlus, BookmarkCheck, ChevronDown, FolderPlus } from 'lucide-react';
import api from '@/lib/api';
import { useState, useEffect, useRef } from 'react';

interface Props {
  word: Word;
  onSaved?: () => void;
}

export default function WordCard({ word, onSaved }: Props) {
  const [saved, setSaved] = useState(word.is_saved ?? false);
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [showFolderMenu, setShowFolderMenu] = useState(false);
  const [addedFolders, setAddedFolders] = useState<Set<string>>(new Set());
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowFolderMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSave = async () => {
    if (saved || saving) return;
    setSaving(true);
    try {
      await api.post('/user-words', { word_id: word.id });
      setSaved(true);
      onSaved?.();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const playAudio = () => {
    if (!word.audio_url || playing) return;
    const audio = new Audio(word.audio_url);
    setPlaying(true);
    audio.play();
    audio.onended = () => setPlaying(false);
  };

  const openFolderMenu = async () => {
    if (!showFolderMenu && folders.length === 0) {
      const res = await api.get('/folders');
      setFolders(res.data);
    }
    setShowFolderMenu((v) => !v);
  };

  const addToFolder = async (folderId: string) => {
    try {
      await api.post(`/folders/${folderId}/words`, { word_id: word.id });
      setAddedFolders((prev) => new Set(prev).add(folderId));
      setSaved(true);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="card hover:shadow-md transition-shadow">
      {/* Header row */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white capitalize">{word.word}</h2>
            {word.part_of_speech && (
              <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full font-medium">
                {word.part_of_speech}
              </span>
            )}
          </div>

          {word.ipa && (
            <div className="flex items-center gap-2 mt-1">
              <span className="text-blue-500 dark:text-blue-400 font-mono text-sm">{word.ipa}</span>
              {word.audio_url && (
                <button
                  onClick={playAudio}
                  className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-colors ${
                    playing
                      ? 'border-blue-400 text-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-300 dark:border-gray-600 text-gray-500 hover:border-blue-400 hover:text-blue-500'
                  }`}
                  aria-label="Play pronunciation"
                >
                  <Volume2 size={12} />
                  {playing ? 'Playing...' : 'Listen'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Add to folder */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={openFolderMenu}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors border border-gray-200 dark:border-gray-700"
              aria-label="Add to folder"
            >
              <FolderPlus size={14} />
              <ChevronDown size={12} />
            </button>

            {showFolderMenu && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-20 py-1">
                {folders.length === 0 ? (
                  <p className="text-xs text-gray-400 px-3 py-2">No folders yet</p>
                ) : (
                  folders.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => addToFolder(f.id)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between transition-colors"
                    >
                      <span className="truncate">{f.name}</span>
                      {addedFolders.has(f.id) && (
                        <span className="text-green-500 text-xs shrink-0 ml-2">✓ Added</span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Save to vocab */}
          <button
            onClick={handleSave}
            disabled={saved || saving}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              saved
                ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-blue-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20'
            }`}
            aria-label={saved ? 'Saved to vocabulary' : 'Save to vocabulary'}
          >
            {saved ? <BookmarkCheck size={14} /> : <BookmarkPlus size={14} />}
            {saving ? 'Saving...' : saved ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>

      {/* Meanings */}
      <div className="mt-4 space-y-2">
        <div className="flex gap-3">
          <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide w-6 shrink-0 mt-0.5">EN</span>
          <p className="text-gray-800 dark:text-gray-200 leading-relaxed">{word.meaning_en}</p>
        </div>
        {word.meaning_vi && (
          <div className="flex gap-3">
            <span className="text-xs font-semibold text-red-400 uppercase tracking-wide w-6 shrink-0 mt-0.5">VI</span>
            <p className="text-gray-600 dark:text-gray-400 leading-relaxed">{word.meaning_vi}</p>
          </div>
        )}
      </div>

      {/* Example */}
      {word.example && (
        <div className="mt-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg px-3 py-2">
          <p className="text-sm text-gray-600 dark:text-gray-400 italic">
            <span className="not-italic text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase mr-2">Example</span>
            {word.example}
          </p>
        </div>
      )}
    </div>
  );
}
