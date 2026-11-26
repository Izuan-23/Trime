'use client';

import React, { useState } from 'react';
import {
  PanelLeftOpen,
  Menu,
  List,
  LayoutGrid,
  Calendar as CalendarIcon,
  SlidersHorizontal,
  Users,
  Plus,
  Check,
} from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';
import {
  CalendarMode,
  GroupByOption,
  SortByOption,
  ViewLayout,
  ViewPreferenceDTO,
} from '@/types/trime';

interface ViewHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  preference: ViewPreferenceDTO;
  onUpdatePreference: (patch: Partial<ViewPreferenceDTO>) => void;
  projectIdForShare?: string;
  memberCount?: number;
  rightSlot?: React.ReactNode;
}

export function ViewHeader({
  title,
  subtitle,
  icon,
  preference,
  onUpdatePreference,
  projectIdForShare,
  memberCount,
  rightSlot,
}: ViewHeaderProps) {
  const {
    sidebarOpen,
    setSidebarOpen,
    setMobileSidebarOpen,
    setShareProjectId,
    openQuickAdd,
  } = useUIStore();

  const [optionsOpen, setOptionsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 bg-surface-base/95 backdrop-blur border-b border-line-subtle px-4 sm:px-8 py-3">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Left: Sidebar Toggle + Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="md:hidden p-1.5 rounded-lg hover:bg-surface-hover text-content-secondary"
            aria-label="Open mobile menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {!sidebarOpen && (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="hidden md:flex p-1.5 rounded-lg hover:bg-surface-hover text-content-secondary"
              title="Open sidebar (M)"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {icon && <span className="shrink-0">{icon}</span>}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">{title}</h1>
              {subtitle && (
                <span className="text-xs text-content-muted font-medium hidden sm:inline">
                  {subtitle}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Layout Switcher + Share + View Options */}
        <div className="flex items-center gap-2">
          {rightSlot}

          {/* Quick Layout Mode Pill Bar */}
          <div className="inline-flex items-center rounded-lg bg-surface-sidebar border border-line-subtle p-0.5 text-xs">
            {(
              [
                { id: 'list', label: 'List', Icon: List },
                { id: 'board', label: 'Board', Icon: LayoutGrid },
                { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
              ] as Array<{ id: ViewLayout; label: string; Icon: typeof List }>
            ).map(({ id, label, Icon }) => {
              const active = preference.layout === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdatePreference({ layout: id })}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                    active
                      ? 'bg-surface-card text-content-primary shadow-sm'
                      : 'text-content-secondary hover:text-content-primary'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>

          {preference.layout === 'calendar' && (
            <div className="inline-flex items-center rounded-lg bg-surface-sidebar border border-line-subtle p-0.5 text-xs">
              {(['week', 'month'] as CalendarMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdatePreference({ calendarMode: mode })}
                  className={`rounded-md px-2 py-1 capitalize font-medium transition ${
                    preference.calendarMode === mode
                      ? 'bg-surface-card text-content-primary shadow-sm'
                      : 'text-content-secondary hover:text-content-primary'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          )}

          {projectIdForShare && (
            <button
              type="button"
              onClick={() => setShareProjectId(projectIdForShare)}
              className="flex items-center gap-1.5 rounded-lg border border-line-subtle bg-surface-card hover:bg-surface-hover px-2.5 py-1.5 text-xs font-medium text-content-primary transition"
            >
              <Users className="w-3.5 h-3.5 text-content-secondary" />
              <span className="hidden sm:inline">Share</span>
              {memberCount && memberCount > 1 ? (
                <span className="rounded-full bg-brand-soft text-brand px-1.5 text-[10px] font-bold">
                  {memberCount}
                </span>
              ) : null}
            </button>
          )}

          {/* View Options Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-line-subtle bg-surface-card hover:bg-surface-hover px-2.5 py-1.5 text-xs font-medium text-content-primary transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-content-secondary" />
              <span className="hidden sm:inline">View</span>
            </button>

            {optionsOpen && (
              <div
                onMouseLeave={() => setOptionsOpen(false)}
                className="absolute right-0 top-10 z-40 w-72 rounded-xl border border-line-strong bg-surface-elevated shadow-modal p-3.5 text-xs space-y-3"
              >
                <div className="font-bold text-content-primary pb-1.5 border-b border-line-subtle">
                  View Options
                </div>

                {/* Show Completed Toggle */}
                <label className="flex items-center justify-between cursor-pointer py-0.5">
                  <span className="text-content-secondary font-medium">Completed tasks</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreference({ showCompleted: !preference.showCompleted })
                    }
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                      preference.showCompleted
                        ? 'bg-brand text-white'
                        : 'bg-surface-hover text-content-secondary'
                    }`}
                  >
                    {preference.showCompleted && <Check className="w-3 h-3" />}
                    {preference.showCompleted ? 'Shown' : 'Hidden'}
                  </button>
                </label>

                {/* Group By */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-content-secondary font-medium">Group by</span>
                  <select
                    value={preference.groupBy}
                    onChange={(e) =>
                      onUpdatePreference({ groupBy: e.target.value as GroupByOption })
                    }
                    className="rounded-lg border border-line-strong bg-surface-card px-2 py-1 text-xs outline-none"
                  >
                    <option value="none">None (Default)</option>
                    <option value="section">Section</option>
                    <option value="dueDate">Due date</option>
                    <option value="priority">Priority</option>
                    <option value="label">Label</option>
                    <option value="project">Project</option>
                    <option value="assignee">Assignee</option>
                  </select>
                </div>

                {/* Sort By */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-content-secondary font-medium">Sort by</span>
                  <div className="flex items-center gap-1">
                    <select
                      value={preference.sortBy}
                      onChange={(e) =>
                        onUpdatePreference({ sortBy: e.target.value as SortByOption })
                      }
                      className="rounded-lg border border-line-strong bg-surface-card px-2 py-1 text-xs outline-none"
                    >
                      <option value="manual">Manual</option>
                      <option value="dueDate">Due date</option>
                      <option value="deadline">Deadline</option>
                      <option value="priority">Priority</option>
                      <option value="alphabetical">Name (A–Z)</option>
                      <option value="duration">Duration</option>
                      <option value="createdAt">Date added</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePreference({
                          sortOrder: preference.sortOrder === 'asc' ? 'desc' : 'asc',
                        })
                      }
                      className="rounded-lg border border-line-strong bg-surface-card px-2 py-1 font-semibold hover:bg-surface-hover"
                      title="Toggle sort direction"
                    >
                      {preference.sortOrder === 'asc' ? '↑' : '↓'}
                    </button>
                  </div>
                </div>

                {/* Filter By */}
                <div className="space-y-1 pt-1 border-t border-line-subtle">
                  <div className="flex items-center justify-between">
                    <span className="text-content-secondary font-medium">Filter tasks</span>
                    {preference.filterQuery && (
                      <button
                        type="button"
                        onClick={() => onUpdatePreference({ filterQuery: '' })}
                        className="text-[11px] text-brand hover:underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={preference.filterQuery}
                    onChange={(e) => onUpdatePreference({ filterQuery: e.target.value })}
                    placeholder="e.g. p1 | @work | !subtask"
                    className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 text-xs outline-none focus:border-brand"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              openQuickAdd({
                projectId: projectIdForShare || undefined,
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-brand hover:bg-brand-hover text-white px-2.5 py-1.5 text-xs font-semibold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">Add task</span>
          </button>
        </div>
      </div>
    </header>
  );
}
