'use client';

import React, { useState, useMemo, useRef } from 'react';
import { format } from 'date-fns';
import {
  Calendar,
  Flag,
  Tag,
  Hash,
  UserPlus,
  Clock,
  Target,
  Repeat,
  SendHorizontal,
  X,
} from 'lucide-react';
import {
  parseTaskInput,
  detectAutocompleteTrigger,
  NLPTokenType,
} from '@/lib/nlp/parser';
import { useWorkspace, useCreateTask } from '@/hooks/useWorkspace';

const TOKEN_STYLES: Record<NLPTokenType, string> = {
  date: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded px-0.5',
  recurrence: 'bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded px-0.5',
  priority: 'bg-red-500/20 text-red-600 dark:text-red-300 rounded px-0.5',
  project: 'bg-blue-500/20 text-blue-700 dark:text-blue-300 rounded px-0.5',
  section: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 rounded px-0.5',
  label: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 rounded px-0.5',
  assignee: 'bg-pink-500/20 text-pink-700 dark:text-pink-300 rounded px-0.5',
  duration: 'bg-teal-500/20 text-teal-700 dark:text-teal-300 rounded px-0.5',
  deadline: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 rounded px-0.5',
};

interface TaskComposerProps {
  defaultProjectId?: string | null;
  defaultSectionId?: string | null;
  defaultDueDate?: string | null;
  parentId?: string | null;
  autoFocus?: boolean;
  compact?: boolean;
  onCancel?: () => void;
  onCreated?: () => void;
}

export function TaskComposer({
  defaultProjectId,
  defaultSectionId,
  defaultDueDate,
  parentId = null,
  autoFocus = true,
  compact = false,
  onCancel,
  onCreated,
}: TaskComposerProps) {
  const { data } = useWorkspace();
  const createTask = useCreateTask();

  const [rawTitle, setRawTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cursorIdx, setCursorIdx] = useState(0);
  const [acIndex, setAcIndex] = useState(0);

  // Manual overrides when user clicks toolbar buttons
  const [manualPriority, setManualPriority] = useState<1 | 2 | 3 | 4 | null>(null);
  const [manualProjectId, setManualProjectId] = useState<string | null>(defaultProjectId ?? null);
  const [manualSectionId, setManualSectionId] = useState<string | null>(defaultSectionId ?? null);
  const [manualDueDate, setManualDueDate] = useState<string | null>(defaultDueDate ?? null);
  const [manualDeadline, setManualDeadline] = useState<string>('');
  const [manualDuration, setManualDuration] = useState<string>('');
  const [manualAssigneeId, setManualAssigneeId] = useState<string>('');

  const inputRef = useRef<HTMLInputElement>(null);

  const nlpContext = useMemo(() => {
    if (!data) return {};
    return {
      projects: data.projects.filter((p) => !p.isArchived).map((p) => ({ id: p.id, name: p.name })),
      sections: data.projects.flatMap((p) =>
        p.sections.map((s) => ({ id: s.id, name: s.name, projectId: p.id }))
      ),
      labels: data.labels.map((l) => ({ id: l.id, name: l.name })),
      users: data.collaborators.map((u) => ({ id: u.id, name: u.name, email: u.email })),
    };
  }, [data]);

  const parsed = useMemo(() => parseTaskInput(rawTitle, nlpContext), [rawTitle, nlpContext]);

  const triggerInfo = useMemo(
    () => detectAutocompleteTrigger(rawTitle, cursorIdx),
    [rawTitle, cursorIdx]
  );

  const suggestions = useMemo(() => {
    if (!triggerInfo || !data) return [];
    const q = triggerInfo.query.toLowerCase();

    if (triggerInfo.trigger === '#') {
      return data.projects
        .filter((p) => !p.isArchived && p.name.toLowerCase().includes(q))
        .map((p) => ({
          id: p.id,
          display: `${p.icon ? p.icon + ' ' : '#'}${p.name}`,
          insert: p.name.includes(' ') ? `#"${p.name}" ` : `#${p.name} `,
        }));
    }
    if (triggerInfo.trigger === '/') {
      const targetProjId = parsed.projectId || manualProjectId;
      const sections = data.projects
        .filter((p) => (!targetProjId ? true : p.id === targetProjId))
        .flatMap((p) => p.sections);
      return sections
        .filter((s) => s.name.toLowerCase().includes(q))
        .map((s) => ({
          id: s.id,
          display: `/${s.name}`,
          insert: s.name.includes(' ') ? `/"${s.name}" ` : `/${s.name} `,
        }));
    }
    if (triggerInfo.trigger === '@') {
      const matches = data.labels
        .filter((l) => l.name.toLowerCase().includes(q))
        .map((l) => ({
          id: l.id,
          display: `@${l.name}`,
          insert: `@${l.name} `,
        }));
      if (q && !data.labels.some((l) => l.name.toLowerCase() === q)) {
        matches.push({
          id: `create-${q}`,
          display: `+ Create label "@${q}"`,
          insert: `@${q} `,
        });
      }
      return matches;
    }
    if (triggerInfo.trigger === '+') {
      return data.collaborators
        .filter(
          (u) =>
            u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
        )
        .map((u) => ({
          id: u.id,
          display: `+${u.name} (${u.email})`,
          insert: u.name.includes(' ') ? `+"${u.name}" ` : `+${u.name} `,
        }));
    }
    return [];
  }, [triggerInfo, data, parsed.projectId, manualProjectId]);

  function applySuggestion(insertText: string) {
    if (!triggerInfo) return;
    const next =
      rawTitle.slice(0, triggerInfo.replaceStart) +
      insertText +
      rawTitle.slice(triggerInfo.replaceEnd);
    const nextPos = triggerInfo.replaceStart + insertText.length;
    setRawTitle(next);
    setCursorIdx(nextPos);
    setAcIndex(0);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextPos, nextPos);
    });
  }

  function renderHighlightedOverlay() {
    if (!rawTitle) return null;
    const segments: React.ReactNode[] = [];
    let pos = 0;

    parsed.tokens.forEach((tok, idx) => {
      if (tok.start > pos) {
        segments.push(<span key={`plain-${idx}`}>{rawTitle.slice(pos, tok.start)}</span>);
      }
      segments.push(
        <mark
          key={`tok-${idx}`}
          className={`${TOKEN_STYLES[tok.type]} font-medium text-transparent`}
        >
          {rawTitle.slice(tok.start, tok.end)}
        </mark>
      );
      pos = tok.end;
    });

    if (pos < rawTitle.length) {
      segments.push(<span key="tail">{rawTitle.slice(pos)}</span>);
    }

    return segments;
  }

  const effectivePriority = parsed.priority ?? manualPriority ?? 4;
  const effectiveProjectId =
    parsed.projectId ??
    manualProjectId ??
    data?.projects.find((p) => p.isInbox)?.id ??
    null;
  const effectiveSectionId = parsed.sectionId ?? manualSectionId ?? null;
  const effectiveDueDate = parsed.explicitNoDate
    ? null
    : parsed.dueDate
      ? parsed.dueDate.toISOString()
      : manualDueDate;
  const effectiveDeadline = parsed.deadline
    ? parsed.deadline.toISOString()
    : manualDeadline
      ? new Date(manualDeadline).toISOString()
      : null;
  const effectiveDuration =
    parsed.durationMinutes ?? (manualDuration ? parseInt(manualDuration, 10) : null);
  const effectiveAssigneeId = parsed.assigneeId ?? (manualAssigneeId || null);

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const clean = parsed.cleanTitle.trim();
    if (!clean) return;

    createTask.mutate({
      title: clean,
      description,
      priority: effectivePriority,
      dueDate: effectiveDueDate,
      hasTime: parsed.hasTime,
      durationMinutes: effectiveDuration,
      deadline: effectiveDeadline,
      recurrenceRule: parsed.recurrenceRule,
      isStrictRecurrence: parsed.isStrictRecurrence,
      projectId: effectiveProjectId,
      sectionId: effectiveSectionId,
      parentId,
      assigneeId: effectiveAssigneeId,
      labelNames: parsed.labels,
    });

    setRawTitle('');
    setDescription('');
    setManualPriority(null);
    setManualDeadline('');
    setManualDuration('');
    onCreated?.();
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAcIndex((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAcIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && triggerInfo && triggerInfo.query.length > 0)) {
        e.preventDefault();
        applySuggestion(suggestions[acIndex]?.insert || suggestions[0].insert);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Escape') {
      onCancel?.();
    }
  }

  if (!data) return null;

  const selectedProject = data.projects.find((p) => p.id === effectiveProjectId);

  return (
    <form
      onSubmit={handleSubmit}
      className="relative rounded-xl border border-line-strong bg-surface-card p-3 shadow-sm focus-within:border-brand/70 transition"
    >
      {/* Real-time NLP Highlighted Input */}
      <div className="relative w-full font-medium text-sm leading-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 whitespace-pre overflow-hidden text-transparent select-none"
        >
          {renderHighlightedOverlay()}
        </div>
        <input
          ref={inputRef}
          autoFocus={autoFocus}
          type="text"
          value={rawTitle}
          onChange={(e) => {
            setRawTitle(e.target.value);
            setCursorIdx(e.target.selectionStart ?? e.target.value.length);
            setAcIndex(0);
          }}
          onClick={(e) => setCursorIdx(e.currentTarget.selectionStart ?? 0)}
          onKeyUp={(e) => setCursorIdx(e.currentTarget.selectionStart ?? 0)}
          onKeyDown={handleInputKeyDown}
          placeholder="Task name — try 'Review Q4 spec tomorrow at 2pm every 2 weeks p1 #Work @deep-focus +Maya 45m {dec 5}'"
          className="relative w-full bg-transparent text-content-primary outline-none placeholder:text-content-muted placeholder:font-normal"
        />
      </div>

      {/* Autocomplete Dropdown for # / @ + */}
      {suggestions.length > 0 && (
        <div className="absolute left-3 top-10 z-50 w-72 rounded-xl border border-line-strong bg-surface-elevated shadow-popover py-1 text-xs">
          {suggestions.slice(0, 8).map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applySuggestion(s.insert);
              }}
              className={`w-full text-left px-3 py-1.5 font-medium transition ${
                idx === acIndex
                  ? 'bg-brand-soft text-brand'
                  : 'text-content-primary hover:bg-surface-hover'
              }`}
            >
              {s.display}
            </button>
          ))}
        </div>
      )}

      {/* Markdown Description Input */}
      {!compact && (
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (Markdown supported)"
          className="mt-1.5 w-full resize-none bg-transparent text-xs text-content-secondary outline-none placeholder:text-content-muted"
        />
      )}

      {/* Live Parsed Metadata Preview Pills */}
      {(effectiveDueDate ||
        parsed.recurrenceRule ||
        parsed.labels.length > 0 ||
        effectiveDuration ||
        effectiveDeadline ||
        effectiveAssigneeId) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          {effectiveDueDate && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 font-medium">
              <Calendar className="w-3 h-3" />
              {format(
                new Date(effectiveDueDate),
                parsed.hasTime ? 'MMM d, h:mm a' : 'MMM d'
              )}
              <button
                type="button"
                onClick={() => setManualDueDate(null)}
                className="hover:opacity-75"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {parsed.recurrenceRule && (
            <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/12 text-purple-700 dark:text-purple-300 px-2 py-0.5 font-medium">
              <Repeat className="w-3 h-3" />
              {parsed.recurrenceRule}
            </span>
          )}

          {effectiveDuration ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/12 text-teal-700 dark:text-teal-300 px-2 py-0.5 font-medium">
              <Clock className="w-3 h-3" />
              {effectiveDuration}m
            </span>
          ) : null}

          {effectiveDeadline && (
            <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/12 text-rose-700 dark:text-rose-300 px-2 py-0.5 font-medium">
              <Target className="w-3 h-3" />
              Deadline: {format(new Date(effectiveDeadline), 'MMM d')}
            </span>
          )}

          {parsed.labels.map((lbl) => (
            <span
              key={lbl}
              className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300 px-2 py-0.5 font-medium"
            >
              <Tag className="w-3 h-3" />@{lbl}
            </span>
          ))}
        </div>
      )}

      {/* Composer Action Bar & Quick Pickers */}
      <div className="mt-2.5 pt-2.5 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {/* Quick Date Input */}
          <label className="inline-flex items-center gap-1 rounded-md border border-line-subtle hover:bg-surface-hover px-2 py-1 text-content-secondary cursor-pointer">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
            <input
              type="date"
              value={effectiveDueDate ? format(new Date(effectiveDueDate), 'yyyy-MM-dd') : ''}
              onChange={(e) =>
                setManualDueDate(e.target.value ? new Date(e.target.value + 'T00:00:00').toISOString() : null)
              }
              className="bg-transparent text-[11px] outline-none w-[98px] cursor-pointer"
            />
          </label>

          {/* Priority Selector */}
          <div className="inline-flex items-center gap-1 rounded-md border border-line-subtle hover:bg-surface-hover px-2 py-1">
            <Flag
              className={`w-3.5 h-3.5 ${
                effectivePriority === 1
                  ? 'text-[#dc4c3e]'
                  : effectivePriority === 2
                    ? 'text-[#eb8909]'
                    : effectivePriority === 3
                      ? 'text-[#246fe0]'
                      : 'text-content-muted'
              }`}
            />
            <select
              value={effectivePriority}
              onChange={(e) => setManualPriority(Number(e.target.value) as 1 | 2 | 3 | 4)}
              className="bg-transparent text-[11px] outline-none cursor-pointer"
            >
              <option value={1}>P1</option>
              <option value={2}>P2</option>
              <option value={3}>P3</option>
              <option value={4}>P4</option>
            </select>
          </div>

          {/* Duration Selector */}
          {!compact && (
            <div className="inline-flex items-center gap-1 rounded-md border border-line-subtle hover:bg-surface-hover px-2 py-1 text-content-secondary">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              <select
                value={manualDuration}
                onChange={(e) => setManualDuration(e.target.value)}
                className="bg-transparent text-[11px] outline-none cursor-pointer"
              >
                <option value="">Duration</option>
                <option value="15">15m</option>
                <option value="30">30m</option>
                <option value="45">45m</option>
                <option value="60">1h</option>
                <option value="90">1h 30m</option>
              </select>
            </div>
          )}

          {/* Separate Deadline Input */}
          {!compact && (
            <label
              title="Hard Deadline"
              className="inline-flex items-center gap-1 rounded-md border border-line-subtle hover:bg-surface-hover px-2 py-1 text-content-secondary cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 text-rose-500" />
              <input
                type="date"
                value={manualDeadline}
                onChange={(e) => setManualDeadline(e.target.value)}
                className="bg-transparent text-[11px] outline-none w-[98px] cursor-pointer"
              />
            </label>
          )}

          {/* Assignee Selector */}
          {!compact && data.collaborators.length > 1 && (
            <div className="inline-flex items-center gap-1 rounded-md border border-line-subtle hover:bg-surface-hover px-2 py-1 text-content-secondary">
              <UserPlus className="w-3.5 h-3.5" />
              <select
                value={effectiveAssigneeId || ''}
                onChange={(e) => setManualAssigneeId(e.target.value)}
                className="bg-transparent text-[11px] outline-none max-w-[90px] cursor-pointer"
              >
                <option value="">Unassigned</option>
                {data.collaborators.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Project Target + Cancel / Submit */}
        <div className="flex items-center gap-2 ml-auto">
          <div className="inline-flex items-center gap-1 rounded-lg bg-surface-sidebar border border-line-subtle px-2 py-1 text-xs">
            <Hash className="w-3 h-3" style={{ color: selectedProject?.color || '#808080' }} />
            <select
              value={effectiveProjectId || ''}
              onChange={(e) => {
                setManualProjectId(e.target.value);
                setManualSectionId(null);
              }}
              className="bg-transparent text-xs font-medium outline-none max-w-[120px] cursor-pointer"
            >
              {data.projects
                .filter((p) => !p.isArchived)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.icon ? `${p.icon} ` : ''}
                    {p.name}
                  </option>
                ))}
            </select>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg bg-surface-hover hover:bg-line-subtle px-3 py-1.5 text-xs font-semibold text-content-secondary transition"
            >
              Cancel
            </button>
          )}

          <button
            type="submit"
            disabled={!parsed.cleanTitle.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover disabled:opacity-40 text-white px-3.5 py-1.5 text-xs font-semibold transition shadow-sm"
          >
            <span>Add task</span>
            <SendHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </form>
  );
}
