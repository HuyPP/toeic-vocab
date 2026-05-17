'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { Folder, Word } from '@/types';
import { Plus, Trash2, Pencil, FolderOpen, Upload, X, Check } from 'lucide-react';

export default function FoldersPage() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<Folder | null>(null);
  const [folderWords, setFolderWords] = useState<Word[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [loading, setLoading] = useState(true);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState('');

  const loadFolders = async () => {
    const res = await api.get('/folders');
    setFolders(res.data);
    setLoading(false);
  };

  useEffect(() => { loadFolders(); }, []);

  const openFolder = async (folder: Folder) => {
    setSelectedFolder(folder);
    const res = await api.get(`/folders/${folder.id}/words`);
    setFolderWords(res.data);
  };

  const createFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await api.post('/folders', { name: newFolderName });
    setNewFolderName('');
    loadFolders();
  };

  const deleteFolder = async (id: string) => {
    if (!confirm('Delete this folder?')) return;
    await api.delete(`/folders/${id}`);
    if (selectedFolder?.id === id) setSelectedFolder(null);
    loadFolders();
  };

  const renameFolder = async (id: string) => {
    if (!editName.trim()) return;
    await api.patch(`/folders/${id}`, { name: editName });
    setEditingId(null);
    loadFolders();
  };

  const removeWord = async (wordId: string) => {
    if (!selectedFolder) return;
    await api.delete(`/folders/${selectedFolder.id}/words/${wordId}`);
    setFolderWords((prev) => prev.filter((w) => w.id !== wordId));
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvFile) return;
    setImporting(true);
    setImportMsg('');
    const formData = new FormData();
    formData.append('file', csvFile);
    if (selectedFolder) formData.append('folder_id', selectedFolder.id);
    try {
      const res = await api.post('/import-csv', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setImportMsg(`Imported ${res.data.imported} of ${res.data.total} words`);
      setCsvFile(null);
      loadFolders();
      if (selectedFolder) openFolder(selectedFolder);
    } catch {
      setImportMsg('Import failed');
    } finally {
      setImporting(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Folders</h1>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Folder list */}
        <div className="space-y-4">
          <form onSubmit={createFolder} className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="New folder name..."
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
            />
            <button type="submit" className="btn-primary px-3" aria-label="Create folder">
              <Plus size={18} />
            </button>
          </form>

          <div className="space-y-2">
            {folders.length === 0 && (
              <p className="text-gray-500 dark:text-gray-400 text-sm text-center py-4">No folders yet</p>
            )}
            {folders.map((folder) => (
              <div
                key={folder.id}
                className={`card p-3 cursor-pointer transition-colors ${selectedFolder?.id === folder.id ? 'border-blue-500 dark:border-blue-400' : ''}`}
                onClick={() => openFolder(folder)}
              >
                {editingId === folder.id ? (
                  <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      className="input flex-1 py-1 text-sm"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      autoFocus
                    />
                    <button onClick={() => renameFolder(folder.id)} className="text-green-600"><Check size={16} /></button>
                    <button onClick={() => setEditingId(null)} className="text-gray-400"><X size={16} /></button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <FolderOpen size={16} className="text-blue-500 shrink-0" />
                      <span className="font-medium text-sm truncate">{folder.name}</span>
                      <span className="text-xs text-gray-400 shrink-0">{folder.word_count}</span>
                    </div>
                    <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => { setEditingId(folder.id); setEditName(folder.name); }} className="p-1 hover:text-blue-600 text-gray-400">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => deleteFolder(folder.id)} className="p-1 hover:text-red-600 text-gray-400">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* CSV Import */}
          <div className="card">
            <h3 className="font-medium text-sm mb-3 flex items-center gap-2"><Upload size={16} /> Import CSV</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Format: word, meaning_en, example</p>
            <form onSubmit={handleImport} className="space-y-2">
              <input
                type="file"
                accept=".csv"
                className="text-sm w-full"
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
              />
              {importMsg && <p className="text-sm text-green-600 dark:text-green-400">{importMsg}</p>}
              <button type="submit" className="btn-primary w-full text-sm py-1.5" disabled={!csvFile || importing}>
                {importing ? 'Importing...' : `Import${selectedFolder ? ` to ${selectedFolder.name}` : ''}`}
              </button>
            </form>
          </div>
        </div>

        {/* Folder words */}
        <div className="md:col-span-2">
          {selectedFolder ? (
            <div className="space-y-4">
              <h2 className="font-semibold text-lg">{selectedFolder.name}</h2>
              {folderWords.length === 0 ? (
                <div className="card text-center py-10 text-gray-500 dark:text-gray-400">
                  No words in this folder yet. Import a CSV or add words from the dictionary.
                </div>
              ) : (
                <div className="space-y-2">
                  {folderWords.map((word) => (
                    <div key={word.id} className="card p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold">{word.word}</span>
                          {word.ipa && <span className="text-gray-400 text-sm">{word.ipa}</span>}
                          {word.part_of_speech && (
                            <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full">
                              {word.part_of_speech}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5 truncate">{word.meaning_en}</p>
                      </div>
                      <button
                        onClick={() => removeWord(word.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors shrink-0"
                        aria-label="Remove word"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="card text-center py-16 text-gray-400 dark:text-gray-600">
              <FolderOpen size={48} className="mx-auto mb-3 opacity-30" />
              <p>Select a folder to view its words</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
