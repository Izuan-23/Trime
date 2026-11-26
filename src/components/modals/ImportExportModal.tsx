'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Upload, FileJson, FileSpreadsheet, X } from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';
import { WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';

export function ImportExportModal() {
  const qc = useQueryClient();
  const { importExportModalOpen, setImportExportModalOpen, pushToast } = useUIStore();

  const [formatType, setFormatType] = useState<'csv' | 'json'>('csv');
  const [pasteContent, setPasteContent] = useState('');
  const [importing, setImporting] = useState(false);

  if (!importExportModalOpen) return null;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const detected = file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv';
    setFormatType(detected);
    setPasteContent(text);
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!pasteContent.trim()) return;
    setImporting(true);
    try {
      const res = await fetch('/api/import-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format: formatType, content: pasteContent }),
      });
      const data = await res.json();
      if (res.ok) {
        qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
        setImportExportModalOpen(false);
        setPasteContent('');
        pushToast({ message: `Imported ${data.importedTasksCount} tasks!` });
      }
    } finally {
      setImporting(false);
    }
  }

  return (
    <div
      onClick={() => setImportExportModalOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-line-strong bg-surface-elevated shadow-modal overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line-subtle">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Download className="w-4 h-4 text-brand" />
            Backup, Import & Export
          </h2>
          <button
            type="button"
            onClick={() => setImportExportModalOpen(false)}
            className="p-1 rounded hover:bg-surface-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 text-sm">
          {/* Export */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-content-muted">
              Export Workspace
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href="/api/import-export?format=json"
                download="trime-workspace-backup.json"
                className="flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-card hover:border-brand py-3 px-4 text-xs font-semibold transition"
              >
                <FileJson className="w-4 h-4 text-brand" />
                Export JSON Backup
              </a>
              <a
                href="/api/import-export?format=csv"
                download="trime-tasks-export.csv"
                className="flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-card hover:border-brand py-3 px-4 text-xs font-semibold transition"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#299438]" />
                Export Tasks CSV
              </a>
            </div>
          </div>

          {/* Import */}
          <form onSubmit={handleImport} className="space-y-3 pt-4 border-t border-line-subtle">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-content-muted">
                Import CSV or JSON
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand cursor-pointer hover:underline">
                <Upload className="w-3.5 h-3.5" />
                Choose file
                <input
                  type="file"
                  accept=".csv,.json"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2 text-xs">
              {(['csv', 'json'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormatType(f)}
                  className={`rounded-lg px-3 py-1 font-semibold uppercase ${
                    formatType === f
                      ? 'bg-brand text-white'
                      : 'bg-surface-hover text-content-secondary'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              placeholder={
                formatType === 'csv'
                  ? 'Title,Priority,Project,Labels\nWrite quarterly review,1,Personal,deep-focus'
                  : '{"tasks":[{"title":"Imported task","priority":2,"projectName":"Inbox"}]}'
              }
              className="w-full rounded-xl border border-line-strong bg-surface-card p-3 font-mono text-xs outline-none focus:border-brand"
            />

            <button
              type="submit"
              disabled={importing || !pasteContent.trim()}
              className="w-full rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-40 text-white py-2.5 text-xs font-semibold transition"
            >
              {importing ? 'Importing...' : `Import ${formatType.toUpperCase()} Tasks`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
