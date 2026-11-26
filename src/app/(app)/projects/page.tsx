'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  FolderKanban,
  Plus,
  ArchiveRestore,
  Archive,
  Users,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace, WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';
import { ProjectDTO } from '@/types/trime';

export default function ProjectsDirectoryPage() {
  const qc = useQueryClient();
  const { data } = useWorkspace();
  const { openProjectModal, setTemplatesModalOpen, setShareProjectId, pushToast } = useUIStore();

  const [tab, setTab] = useState<'active' | 'shared' | 'archived'>('active');

  if (!data) return null;

  const nonInbox = data.projects.filter((p) => !p.isInbox);
  const displayed = nonInbox.filter((p) => {
    if (tab === 'archived') return p.isArchived;
    if (tab === 'shared') return !p.isArchived && (p.isShared || p.members.length > 1);
    return !p.isArchived;
  });

  async function toggleArchive(proj: ProjectDTO) {
    await fetch(`/api/projects/${proj.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isArchived: !proj.isArchived }),
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({
      message: proj.isArchived ? `Restored #${proj.name}` : `Archived #${proj.name}`,
    });
  }

  async function deleteProject(proj: ProjectDTO) {
    await fetch(`/api/projects/${proj.id}`, { method: 'DELETE' });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({ message: `Deleted #${proj.name}` });
  }

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-brand" />
            My Projects
          </h1>
          <p className="text-xs text-content-secondary mt-0.5">
            Organize nested sub-projects, shared team workspaces, templates, and archives.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTemplatesModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-card hover:bg-surface-hover px-3 py-2 text-xs font-semibold transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-500" />
            Browse Templates
          </button>
          <button
            type="button"
            onClick={() => openProjectModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white px-3.5 py-2 text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Project
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-line-subtle pb-2 text-xs font-semibold">
        {(
          [
            { id: 'active', label: 'Active' },
            { id: 'shared', label: 'Shared' },
            { id: 'archived', label: 'Archived' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-1.5 transition ${
              tab === t.id
                ? 'bg-brand-soft text-brand'
                : 'text-content-secondary hover:bg-surface-hover'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="divide-y divide-line-subtle rounded-2xl border border-line-subtle bg-surface-card overflow-hidden">
        {displayed.length === 0 ? (
          <div className="p-10 text-center text-sm text-content-muted">
            No {tab} projects right now.
          </div>
        ) : (
          displayed.map((p) => {
            const openCount = data.tasks.filter(
              (t) => t.projectId === p.id && !t.isCompleted && !t.parentId
            ).length;
            const parentProj = p.parentId
              ? data.projects.find((x) => x.id === p.parentId)
              : null;

            return (
              <div
                key={p.id}
                className="flex items-center justify-between px-4 py-3 hover:bg-surface-hover/60 transition"
              >
                <Link href={`/projects/${p.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                  {p.icon ? (
                    <span className="text-lg">{p.icon}</span>
                  ) : (
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate flex items-center gap-2">
                      <span>{p.name}</span>
                      {parentProj && (
                        <span className="text-[11px] font-normal text-content-muted">
                          in #{parentProj.name}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-content-muted">
                      {openCount} open task{openCount === 1 ? '' : 's'} · {p.sections.length} section
                      {p.sections.length === 1 ? '' : 's'}
                    </div>
                  </div>
                </Link>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShareProjectId(p.id)}
                    className="p-1.5 rounded-lg hover:bg-surface-hover text-content-secondary"
                    title="Share project"
                  >
                    <Users className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleArchive(p)}
                    className="p-1.5 rounded-lg hover:bg-surface-hover text-content-secondary"
                    title={p.isArchived ? 'Restore project' : 'Archive project'}
                  >
                    {p.isArchived ? (
                      <ArchiveRestore className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Archive className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProject(p)}
                    className="p-1.5 rounded-lg hover:bg-surface-hover text-red-500"
                    title="Delete project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
