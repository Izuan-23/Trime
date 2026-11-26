'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Inbox,
  Calendar,
  CalendarDays,
  SlidersHorizontal,
  Activity,
  Plus,
  Trophy,
  Palette,
  Download,
  CheckCircle2,
  Hash,
  Tag,
  Filter,
} from 'lucide-react';
import { useWorkspace, useUpdateUserSettings } from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';
import { ThemeName } from '@/types/trime';

export function CommandPalette() {
  const router = useRouter();
  const { data } = useWorkspace();
  const updateSettings = useUpdateUserSettings();

  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    openQuickAdd,
    setActiveTaskId,
    setKarmaModalOpen,
    setImportExportModalOpen,
    setTemplatesModalOpen,
    openProjectModal,
  } = useUIStore();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [commandPaletteOpen]);

  const items = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();

    const list: Array<{
      id: string;
      group: string;
      label: string;
      subtitle?: string;
      icon: React.ReactNode;
      onSelect: () => void;
    }> = [
      {
        id: 'nav-inbox',
        group: 'Navigation',
        label: 'Go to Inbox',
        subtitle: 'G then I',
        icon: <Inbox className="w-4 h-4 text-[#246fe0]" />,
        onSelect: () => router.push('/inbox'),
      },
      {
        id: 'nav-today',
        group: 'Navigation',
        label: 'Go to Today',
        subtitle: 'G then T',
        icon: <Calendar className="w-4 h-4 text-[#299438]" />,
        onSelect: () => router.push('/today'),
      },
      {
        id: 'nav-upcoming',
        group: 'Navigation',
        label: 'Go to Upcoming',
        subtitle: 'G then U',
        icon: <CalendarDays className="w-4 h-4 text-[#884dff]" />,
        onSelect: () => router.push('/upcoming'),
      },
      {
        id: 'nav-filters',
        group: 'Navigation',
        label: 'Go to Filters & Labels',
        icon: <SlidersHorizontal className="w-4 h-4 text-[#eb8909]" />,
        onSelect: () => router.push('/filters-labels'),
      },
      {
        id: 'nav-activity',
        group: 'Navigation',
        label: 'Go to Activity Log',
        icon: <Activity className="w-4 h-4 text-content-secondary" />,
        onSelect: () => router.push('/activity'),
      },
      {
        id: 'act-add-task',
        group: 'Quick Actions',
        label: 'Quick Add Task',
        subtitle: 'Q',
        icon: <Plus className="w-4 h-4 text-brand" />,
        onSelect: () => openQuickAdd(),
      },
      {
        id: 'act-add-proj',
        group: 'Quick Actions',
        label: 'Create New Project',
        icon: <Hash className="w-4 h-4 text-brand" />,
        onSelect: () => openProjectModal(),
      },
      {
        id: 'act-templates',
        group: 'Quick Actions',
        label: 'Browse Project Templates',
        icon: <Hash className="w-4 h-4 text-purple-500" />,
        onSelect: () => setTemplatesModalOpen(true),
      },
      {
        id: 'act-karma',
        group: 'Quick Actions',
        label: 'Open Trime Karma & Productivity',
        icon: <Trophy className="w-4 h-4 text-amber-500" />,
        onSelect: () => setKarmaModalOpen(true),
      },
      {
        id: 'act-import-export',
        group: 'Quick Actions',
        label: 'Import / Export CSV & JSON',
        icon: <Download className="w-4 h-4 text-content-secondary" />,
        onSelect: () => setImportExportModalOpen(true),
      },
    ];

    // Themes
    const themes: Array<{ id: ThemeName; name: string }> = [
      { id: 'trime-red', name: 'Trime Red' },
      { id: 'light', name: 'Light' },
      { id: 'dark', name: 'Dark' },
      { id: 'tangerine', name: 'Tangerine' },
      { id: 'graphite', name: 'Graphite' },
    ];
    for (const th of themes) {
      list.push({
        id: `theme-${th.id}`,
        group: 'Themes',
        label: `Switch Theme: ${th.name}`,
        icon: <Palette className="w-4 h-4 text-brand" />,
        onSelect: () => updateSettings.mutate({ theme: th.id }),
      });
    }

    // Projects
    for (const p of data.projects.filter((x) => !x.isInbox && !x.isArchived)) {
      list.push({
        id: `proj-${p.id}`,
        group: 'Projects',
        label: `${p.icon ? p.icon + ' ' : '#'}${p.name}`,
        icon: <Hash className="w-4 h-4" style={{ color: p.color }} />,
        onSelect: () => router.push(`/projects/${p.id}`),
      });
    }

    // Filters & Labels
    for (const f of data.filters) {
      list.push({
        id: `flt-${f.id}`,
        group: 'Filters',
        label: f.name,
        subtitle: f.query,
        icon: <Filter className="w-4 h-4" style={{ color: f.color }} />,
        onSelect: () => router.push(`/filters-labels/filters/${f.id}`),
      });
    }

    for (const l of data.labels) {
      list.push({
        id: `lbl-${l.id}`,
        group: 'Labels',
        label: `@${l.name}`,
        icon: <Tag className="w-4 h-4" style={{ color: l.color }} />,
        onSelect: () => router.push(`/filters-labels/labels/${l.id}`),
      });
    }

    // Tasks
    for (const t of data.tasks.filter((x) => !x.isCompleted)) {
      list.push({
        id: `task-${t.id}`,
        group: 'Tasks',
        label: t.title,
        subtitle: `P${t.priority}`,
        icon: <CheckCircle2 className="w-4 h-4 text-content-muted" />,
        onSelect: () => setActiveTaskId(t.id),
      });
    }

    if (!q) return list.slice(0, 18);
    return list
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [
    data,
    query,
    router,
    openQuickAdd,
    openProjectModal,
    setTemplatesModalOpen,
    setKarmaModalOpen,
    setImportExportModalOpen,
    updateSettings,
    setActiveTaskId,
  ]);

  if (!commandPaletteOpen) return null;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      setCommandPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      const target = items[activeIndex];
      setCommandPaletteOpen(false);
      target.onSelect();
    }
  }

  return (
    <div
      onClick={() => setCommandPaletteOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 backdrop-blur-[1px] pt-[12vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl rounded-2xl border border-line-strong bg-surface-elevated shadow-modal overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-line-subtle">
          <Search className="w-4 h-4 text-content-muted shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search tasks, jump to projects, switch themes, or run commands..."
            className="flex-1 bg-transparent text-sm text-content-primary outline-none placeholder:text-content-muted"
          />
          <kbd className="rounded bg-surface-hover px-1.5 py-0.5 text-[10px] font-mono text-content-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-content-muted">
              No matching tasks, projects, or commands found.
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  setCommandPaletteOpen(false);
                  item.onSelect();
                }}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
                  idx === activeIndex ? 'bg-brand-soft text-brand' : 'text-content-primary hover:bg-surface-hover'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  <span className="truncate font-medium">{item.label}</span>
                  <span className="text-[11px] text-content-muted shrink-0">· {item.group}</span>
                </div>
                {item.subtitle && (
                  <span className="text-xs font-mono text-content-muted shrink-0">{item.subtitle}</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
