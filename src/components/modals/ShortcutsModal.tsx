'use client';

import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';

const SHORTCUTS = [
  { group: 'General', keys: ['Q'], desc: 'Open Quick Add task composer' },
  { group: 'General', keys: ['/', 'Ctrl + K'], desc: 'Open Command Palette & global search' },
  { group: 'General', keys: ['M'], desc: 'Collapse / expand sidebar' },
  { group: 'General', keys: ['V'], desc: 'Cycle view layout (List → Board → Calendar)' },
  { group: 'General', keys: ['?'], desc: 'Show keyboard shortcuts reference' },
  { group: 'General', keys: ['Esc'], desc: 'Close modal / drawer or clear multi-selection' },
  { group: 'Navigation', keys: ['G', 'then', 'I'], desc: 'Go to Inbox' },
  { group: 'Navigation', keys: ['G', 'then', 'T'], desc: 'Go to Today' },
  { group: 'Navigation', keys: ['G', 'then', 'U'], desc: 'Go to Upcoming' },
  { group: 'Navigation', keys: ['G', 'then', 'F'], desc: 'Go to Filters & Labels' },
  { group: 'Navigation', keys: ['G', 'then', 'P'], desc: 'Go to My Projects' },
  { group: 'Navigation', keys: ['G', 'then', 'A'], desc: 'Go to Activity Log' },
  { group: 'Tasks & Editing', keys: ['Shift + Click'], desc: 'Toggle task multi-selection' },
  { group: 'Tasks & Editing', keys: ['Ctrl + Z'], desc: 'Undo last task action' },
  { group: 'Tasks & Editing', keys: ['Ctrl + Y'], desc: 'Redo last undone action' },
];

export function ShortcutsModal() {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useUIStore();

  if (!shortcutsModalOpen) return null;

  return (
    <div
      onClick={() => setShortcutsModalOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-line-strong bg-surface-elevated shadow-modal overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line-subtle">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-brand" />
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={() => setShortcutsModalOpen(false)}
            className="p-1 rounded hover:bg-surface-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[75vh] overflow-y-auto divide-y divide-line-subtle text-xs">
          {SHORTCUTS.map((s, idx) => (
            <div key={idx} className="flex items-center justify-between py-2.5 gap-4">
              <span className="text-content-primary font-medium">{s.desc}</span>
              <div className="flex items-center gap-1 shrink-0">
                {s.keys.map((k, kIdx) =>
                  k === 'then' ? (
                    <span key={kIdx} className="text-content-muted px-0.5">
                      then
                    </span>
                  ) : (
                    <kbd
                      key={kIdx}
                      className="rounded-md border border-line-strong bg-surface-sidebar px-2 py-0.5 font-mono text-[11px] font-semibold"
                    >
                      {k}
                    </kbd>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
