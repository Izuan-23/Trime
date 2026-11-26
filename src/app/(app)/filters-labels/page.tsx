'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  SlidersHorizontal,
  Filter,
  Tag,
  Plus,
  Star,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useWorkspace, WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';
import { validateFilterQuery, evaluateFilterQuery } from '@/lib/filters/engine';
import { buildFilterEvalContext } from '@/lib/view-helpers';

const QUERY_EXAMPLES = [
  'today & p1',
  'overdue | today',
  '@work & !@waiting',
  '#Personal & no date',
  '7 days',
  'assigned to: me',
  'subtask',
];

export default function FiltersAndLabelsPage() {
  const qc = useQueryClient();
  const { data } = useWorkspace();

  const [filterName, setFilterName] = useState('');
  const [filterQuery, setFilterQuery] = useState('today & p1');
  const [filterColor, setFilterColor] = useState('#dc4c3e');

  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState('#eb8909');

  if (!data) return null;

  const syntaxCheck = validateFilterQuery(filterQuery);
  const evalCtx = buildFilterEvalContext(data.user.id, data.projects);
  const projMap = new Map(data.projects.map((p) => [p.id, p.name]));
  const secMap = new Map(
    data.projects.flatMap((p) => p.sections.map((s) => [s.id, s.name] as const))
  );

  const enrichedTasks = data.tasks.map((t) => ({
    ...t,
    projectName: projMap.get(t.projectId),
    sectionName: t.sectionId ? secMap.get(t.sectionId) : null,
    assigneeName: t.assignee?.name ?? null,
    assigneeEmail: t.assignee?.email ?? null,
  }));

  const liveMatchCount = syntaxCheck.valid
    ? evaluateFilterQuery(filterQuery, enrichedTasks, evalCtx).length
    : 0;

  async function handleAddFilter(e: React.FormEvent) {
    e.preventDefault();
    if (!filterName.trim() || !syntaxCheck.valid) return;
    await fetch('/api/filters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: filterName.trim(),
        query: filterQuery.trim(),
        color: filterColor,
      }),
    });
    setFilterName('');
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  async function handleAddLabel(e: React.FormEvent) {
    e.preventDefault();
    const clean = labelName.trim().replace(/^@/, '');
    if (!clean) return;
    await fetch('/api/labels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: clean, color: labelColor }),
    });
    setLabelName('');
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-8 py-8 space-y-10">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <SlidersHorizontal className="w-6 h-6 text-[#eb8909]" />
          Filters & Labels
        </h1>
        <p className="text-xs text-content-secondary mt-1">
          Build custom boolean smart views and organize tasks with `@labels`.
        </p>
      </div>

      {/* Filters Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Filter className="w-4 h-4 text-brand" />
            Saved Boolean Filters ({data.filters.length})
          </h2>
        </div>

        {/* Create Boolean Filter Builder */}
        <form
          onSubmit={handleAddFilter}
          className="rounded-2xl border border-line-strong bg-surface-card p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={filterName}
              onChange={(e) => setFilterName(e.target.value)}
              placeholder="Filter name (e.g., Focus Sprint)"
              className="rounded-lg border border-line-strong bg-surface-base px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Query e.g. (overdue | today) & p1"
                className="flex-1 rounded-lg border border-line-strong bg-surface-base px-3 py-2 text-sm font-mono outline-none focus:border-brand"
              />
              <input
                type="color"
                value={filterColor}
                onChange={(e) => setFilterColor(e.target.value)}
                className="w-10 h-10 rounded-lg cursor-pointer bg-transparent"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-content-muted">Try:</span>
              {QUERY_EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setFilterQuery(ex)}
                  className="rounded bg-surface-hover hover:bg-brand-soft hover:text-brand px-2 py-0.5 font-mono text-[11px] transition"
                >
                  {ex}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {syntaxCheck.valid ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Valid ({liveMatchCount} matching)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-red-500 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {syntaxCheck.error}
                </span>
              )}

              <button
                type="submit"
                disabled={!syntaxCheck.valid || !filterName.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-brand text-white px-3.5 py-1.5 font-semibold disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" /> Save Filter
              </button>
            </div>
          </div>
        </form>

        {/* Saved Filters List */}
        <div className="divide-y divide-line-subtle rounded-2xl border border-line-subtle bg-surface-card overflow-hidden">
          {data.filters.map((f) => {
            const count = evaluateFilterQuery(f.query, enrichedTasks, evalCtx).length;
            return (
              <div
                key={f.id}
                className="flex items-center justify-between px-4 py-3 hover:bg-surface-hover/50 transition"
              >
                <Link
                  href={`/filters-labels/filters/${f.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <span
                    className="w-3 h-3 rounded-sm rotate-45 shrink-0"
                    style={{ backgroundColor: f.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{f.name}</div>
                    <div className="text-xs font-mono text-content-muted truncate">{f.query}</div>
                  </div>
                </Link>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-content-muted">{count}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/filters', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: f.id, isFavorite: !f.isFavorite }),
                      });
                      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
                    }}
                    className={`p-1.5 rounded-lg hover:bg-surface-hover ${
                      f.isFavorite ? 'text-amber-500' : 'text-content-muted'
                    }`}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/filters?id=${f.id}`, { method: 'DELETE' });
                      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
                    }}
                    className="p-1.5 rounded-lg hover:bg-surface-hover text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Labels Section */}
      <section className="space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#eb8909]" />
          Labels ({data.labels.length})
        </h2>

        <form onSubmit={handleAddLabel} className="flex gap-2 max-w-md">
          <input
            type="text"
            required
            value={labelName}
            onChange={(e) => setLabelName(e.target.value)}
            placeholder="New @label name..."
            className="flex-1 rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <input
            type="color"
            value={labelColor}
            onChange={(e) => setLabelColor(e.target.value)}
            className="w-10 h-10 rounded-lg cursor-pointer bg-transparent"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-brand text-white px-4 py-2 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Label
          </button>
        </form>

        <div className="divide-y divide-line-subtle rounded-2xl border border-line-subtle bg-surface-card overflow-hidden">
          {data.labels.map((l) => {
            const count = data.tasks.filter(
              (t) => !t.isCompleted && t.labels.some((tl) => tl.id === l.id)
            ).length;
            return (
              <div
                key={l.id}
                className="flex items-center justify-between px-4 py-3 hover:bg-surface-hover/50 transition"
              >
                <Link
                  href={`/filters-labels/labels/${l.id}`}
                  className="flex items-center gap-2.5 flex-1"
                >
                  <Tag className="w-4 h-4" style={{ color: l.color }} />
                  <span className="text-sm font-semibold">@{l.name}</span>
                </Link>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-content-muted">{count}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/labels', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: l.id, isFavorite: !l.isFavorite }),
                      });
                      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
                    }}
                    className={`p-1.5 rounded-lg hover:bg-surface-hover ${
                      l.isFavorite ? 'text-amber-500' : 'text-content-muted'
                    }`}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/labels?id=${l.id}`, { method: 'DELETE' });
                      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
                    }}
                    className="p-1.5 rounded-lg hover:bg-surface-hover text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
