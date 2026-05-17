'use client';

import { useEffect, useState, useRef } from 'react';
import api from '@/lib/api';
import { Folder } from '@/types';
import { Upload, CheckCircle, XCircle, Loader2, AlertCircle, FileText } from 'lucide-react';
import clsx from 'clsx';

interface ProgressItem {
  word: string;
  status: 'imported' | 'exists' | 'not_found' | 'error' | 'pending' | 'loading';
  ipa?: string;
  meaning_en?: string;
  meaning_vi?: string;
}

interface DoneResult {
  imported: number;
  failed: number;
  total: number;
}

export default function ImportPage() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState('');
  const [wordInput, setWordInput] = useState('');
  const [parsedWords, setParsedWords] = useState<string[]>([]);
  const [progress, setProgress] = useState<ProgressItem[]>([]);
  const [done, setDone] = useState<DoneResult | null>(null);
  const [running, setRunning] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get('/folders').then((res) => setFolders(res.data));
  }, []);

  const parseWords = (text: string) => {
    const words = text
      .split(/[\n,;\t]+/)
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w.length > 0 && /^[a-z\s-]+$/.test(w));
    const unique = [...new Set(words)];
    setParsedWords(unique);
    return unique;
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setWordInput(e.target.value);
    parseWords(e.target.value);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setWordInput(text);
      parseWords(text);
    };
    reader.readAsText(file);
  };

  const startImport = async () => {
    if (parsedWords.length === 0 || running) return;

    setRunning(true);
    setDone(null);
    setProgress(parsedWords.map((w) => ({ word: w, status: 'pending' })));

    const token = localStorage.getItem('token');

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/import-words`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            words: parsedWords,
            folder_id: selectedFolder || undefined,
          }),
        }
      );

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done: streamDone, value } = await reader.read();
        if (streamDone) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event = JSON.parse(line.slice(6));

            if (event.type === 'progress') {
              setProgress((prev) =>
                prev.map((p) =>
                  p.word === event.word
                    ? {
                        word: event.word,
                        status: event.status,
                        ipa: event.ipa,
                        meaning_en: event.meaning_en,
                        meaning_vi: event.meaning_vi,
                      }
                    : p
                )
              );
              // Mark next word as loading
              setProgress((prev) => {
                const nextPending = prev.findIndex((p) => p.status === 'pending');
                if (nextPending === -1) return prev;
                return prev.map((p, i) =>
                  i === nextPending ? { ...p, status: 'loading' } : p
                );
              });
              // Auto scroll
              progressRef.current?.lastElementChild?.scrollIntoView({ behavior: 'smooth' });
            }

            if (event.type === 'done') {
              setDone({ imported: event.imported, failed: event.failed, total: event.total });
              setRunning(false);
            }
          } catch {
            // ignore parse errors
          }
        }
      }
    } catch (err) {
      console.error(err);
      setRunning(false);
    }
  };

  const statusIcon = (status: ProgressItem['status']) => {
    switch (status) {
      case 'imported': return <CheckCircle size={16} className="text-green-500 shrink-0" />;
      case 'exists':   return <CheckCircle size={16} className="text-blue-400 shrink-0" />;
      case 'not_found':return <XCircle size={16} className="text-gray-400 shrink-0" />;
      case 'error':    return <XCircle size={16} className="text-red-500 shrink-0" />;
      case 'loading':  return <Loader2 size={16} className="text-yellow-500 animate-spin shrink-0" />;
      default:         return <div className="w-4 h-4 rounded-full border-2 border-gray-300 dark:border-gray-600 shrink-0" />;
    }
  };

  const statusLabel = (status: ProgressItem['status']) => {
    switch (status) {
      case 'imported':  return <span className="text-xs text-green-600 dark:text-green-400">Imported</span>;
      case 'exists':    return <span className="text-xs text-blue-500">Already exists</span>;
      case 'not_found': return <span className="text-xs text-gray-400">Not found</span>;
      case 'error':     return <span className="text-xs text-red-500">Error</span>;
      case 'loading':   return <span className="text-xs text-yellow-500">Looking up...</span>;
      default:          return <span className="text-xs text-gray-400">Waiting</span>;
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Import Word List</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
          Paste a list of English words — IPA, meaning, and Vietnamese translation are generated automatically
        </p>
      </div>

      {!running && !done && (
        <div className="space-y-4">
          {/* Input area */}
          <div className="card space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Word List
                <span className="text-gray-400 font-normal ml-2">— one per line, or comma/semicolon separated</span>
              </label>
              <textarea
                className="input min-h-40 font-mono text-sm resize-y"
                placeholder={`accomplish\nanticipate\ncollaborate\ndeadline\nnegotiate\n\nor: accomplish, anticipate, collaborate`}
                value={wordInput}
                onChange={handleTextChange}
              />
            </div>

            {/* File upload */}
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-gray-300 dark:border-gray-600 hover:border-blue-400 cursor-pointer text-sm text-gray-500 transition-colors">
                <FileText size={16} />
                Upload .txt file
                <input type="file" accept=".txt,.csv" className="hidden" onChange={handleFileUpload} />
              </label>
              {parsedWords.length > 0 && (
                <span className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                  {parsedWords.length} word{parsedWords.length !== 1 ? 's' : ''} detected
                </span>
              )}
            </div>

            {/* Preview */}
            {parsedWords.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 mb-2">Preview:</p>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {parsedWords.map((w) => (
                    <span key={w} className="px-2 py-0.5 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 text-xs rounded-full">
                      {w}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Options */}
          <div className="card space-y-3">
            <h3 className="font-medium text-sm">Options</h3>
            <div>
              <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Add to folder (optional)</label>
              <select className="input" value={selectedFolder} onChange={(e) => setSelectedFolder(e.target.value)}>
                <option value="">My Vocabulary only</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>

            {parsedWords.length > 50 && (
              <div className="flex items-start gap-2 text-sm text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-3">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{parsedWords.length} words detected. Import may take ~{Math.ceil(parsedWords.length * 0.4 / 60)} minutes due to API rate limits.</span>
              </div>
            )}
          </div>

          <button
            onClick={startImport}
            disabled={parsedWords.length === 0}
            className="btn-primary w-full flex items-center justify-center gap-2 py-3"
          >
            <Upload size={18} />
            Import {parsedWords.length > 0 ? `${parsedWords.length} words` : ''}
          </button>
        </div>
      )}

      {/* Progress */}
      {(running || done) && (
        <div className="space-y-4">
          {/* Summary bar */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium">
                {running ? 'Importing...' : 'Import Complete'}
              </h3>
              {done && (
                <div className="flex gap-3 text-sm">
                  <span className="text-green-600 dark:text-green-400 font-medium">✓ {done.imported} imported</span>
                  {done.failed > 0 && <span className="text-red-500">✗ {done.failed} failed</span>}
                </div>
              )}
            </div>

            {/* Progress bar */}
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className={clsx('h-2 rounded-full transition-all duration-300', done ? 'bg-green-500' : 'bg-blue-600')}
                style={{
                  width: `${(progress.filter((p) => p.status !== 'pending' && p.status !== 'loading').length / progress.length) * 100}%`
                }}
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {progress.filter((p) => p.status !== 'pending' && p.status !== 'loading').length} / {progress.length}
            </p>
          </div>

          {/* Word list */}
          <div className="card p-0 overflow-hidden">
            <div ref={progressRef} className="divide-y divide-gray-100 dark:divide-gray-800 max-h-96 overflow-y-auto">
              {progress.map((item) => (
                <div key={item.word} className={clsx(
                  'flex items-start gap-3 px-4 py-3 transition-colors',
                  item.status === 'loading' && 'bg-yellow-50 dark:bg-yellow-900/10',
                  item.status === 'imported' && 'bg-green-50/50 dark:bg-green-900/5',
                )}>
                  <div className="mt-0.5">{statusIcon(item.status)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{item.word}</span>
                      {item.ipa && <span className="text-xs text-blue-500 font-mono">{item.ipa}</span>}
                      {statusLabel(item.status)}
                    </div>
                    {item.meaning_en && (
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 truncate">{item.meaning_en}</p>
                    )}
                    {item.meaning_vi && (
                      <p className="text-xs text-gray-500 dark:text-gray-500 truncate">{item.meaning_vi}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {done && (
            <button
              onClick={() => { setDone(null); setProgress([]); setWordInput(''); setParsedWords([]); }}
              className="btn-secondary w-full"
            >
              Import More Words
            </button>
          )}
        </div>
      )}
    </div>
  );
}
