'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '@/store/useUIStore';
import { useWorkspace, WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';
import { ViewLayout } from '@/types/trime';

export function useKeyboardShortcuts() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data } = useWorkspace();

  const chordRef = useRef<{ key: string; ts: number } | null>(null);

  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const state = useUIStore.getState();

      // Cmd/Ctrl + K always opens Command Palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        state.setCommandPaletteOpen(!state.commandPaletteOpen);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (state.commandPaletteOpen) state.setCommandPaletteOpen(false);
        else if (state.quickAddOpen) state.closeQuickAdd();
        else if (state.activeTaskId) state.setActiveTaskId(null);
        else if (state.shortcutsModalOpen) state.setShortcutsModalOpen(false);
        else if (state.karmaModalOpen) state.setKarmaModalOpen(false);
        else if (state.importExportModalOpen) state.setImportExportModalOpen(false);
        else if (state.templatesModalOpen) state.setTemplatesModalOpen(false);
        else if (state.selectedTaskIds.length > 0) state.clearSelectedTasks();
        return;
      }

      if (isTyping) return;

      // Undo / Redo
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          await state.triggerRedo();
        } else {
          await state.triggerUndo();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        await state.triggerRedo();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const lower = e.key.toLowerCase();

      // Handle G-chord navigation: G then I / T / U / F / P / A
      if (chordRef.current && Date.now() - chordRef.current.ts < 1000) {
        if (chordRef.current.key === 'g') {
          chordRef.current = null;
          if (lower === 'i') {
            e.preventDefault();
            router.push('/inbox');
            return;
          }
          if (lower === 't') {
            e.preventDefault();
            router.push('/today');
            return;
          }
          if (lower === 'u') {
            e.preventDefault();
            router.push('/upcoming');
            return;
          }
          if (lower === 'f' || lower === 'l') {
            e.preventDefault();
            router.push('/filters-labels');
            return;
          }
          if (lower === 'p') {
            e.preventDefault();
            router.push('/projects');
            return;
          }
          if (lower === 'a') {
            e.preventDefault();
            router.push('/activity');
            return;
          }
        }
      }

      if (lower === 'g') {
        chordRef.current = { key: 'g', ts: Date.now() };
        return;
      }

      if (lower === 'q') {
        e.preventDefault();
        state.openQuickAdd();
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        state.setCommandPaletteOpen(true);
        return;
      }

      if (lower === 'm') {
        e.preventDefault();
        state.toggleSidebar();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        state.setShortcutsModalOpen(!state.shortcutsModalOpen);
        return;
      }

      // Cycle View Layout (List -> Board -> Calendar)
      if (lower === 'v' && data) {
        e.preventDefault();
        const viewKey = state.activeViewKey || 'today';
        const curLayout = data.viewPreferences[viewKey]?.layout || 'list';
        const order: ViewLayout[] = ['list', 'board', 'calendar'];
        const nextLayout = order[(order.indexOf(curLayout) + 1) % order.length];
        await fetch('/api/view-options', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(data.viewPreferences[viewKey] || {}),
            viewKey,
            layout: nextLayout,
          }),
        });
        qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
        state.pushToast({ message: `Switched view to ${nextLayout}` });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [router, data, qc]);
}
