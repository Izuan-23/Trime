'use client';

import React from 'react';
import { Undo2, Redo2, X, Sparkles } from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';

export function UndoToastHost() {
  const toasts = useUIStore((s) => s.toasts);
  const dismissToast = useUIStore((s) => s.dismissToast);
  const triggerUndo = useUIStore((s) => s.triggerUndo);
  const redoStack = useUIStore((s) => s.redoStack);
  const triggerRedo = useUIStore((s) => s.triggerRedo);

  if (toasts.length === 0 && redoStack.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center justify-between gap-3 rounded-lg bg-[#202020] text-white px-3.5 py-2.5 text-xs shadow-modal border border-white/10"
        >
          <div className="flex items-center gap-2 min-w-0">
            {toast.type === 'karma' && <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
            <span className="truncate font-medium">{toast.message}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {toast.undoAction && (
              <button
                type="button"
                onClick={() => triggerUndo(toast.undoAction)}
                className="inline-flex items-center gap-1 rounded px-2 py-1 font-semibold text-[#ff7066] hover:bg-white/10 transition"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
            )}
            {redoStack.length > 0 && (
              <button
                type="button"
                onClick={() => triggerRedo()}
                className="inline-flex items-center gap-1 rounded px-1.5 py-1 font-semibold text-sky-400 hover:bg-white/10 transition"
                title="Redo"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/10 transition"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
