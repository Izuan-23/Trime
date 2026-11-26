'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { Filter } from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { evaluateFilterQuery } from '@/lib/filters/engine';
import { buildFilterEvalContext } from '@/lib/view-helpers';
import { UnifiedTaskView } from '@/components/views/UnifiedTaskView';

export default function SavedFilterDetailPage() {
  const params = useParams<{ id: string }>();
  const { data } = useWorkspace();

  if (!data) return null;

  const filter = data.filters.find((f) => f.id === params.id);
  if (!filter) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-content-muted">
        Filter not found.
      </div>
    );
  }

  const ctx = buildFilterEvalContext(data.user.id, data.projects);
  const projMap = new Map(data.projects.map((p) => [p.id, p.name]));
  const secMap = new Map(
    data.projects.flatMap((p) => p.sections.map((s) => [s.id, s.name] as const))
  );

  const enriched = data.tasks.map((t) => ({
    ...t,
    projectName: projMap.get(t.projectId),
    sectionName: t.sectionId ? secMap.get(t.sectionId) : null,
    assigneeName: t.assignee?.name ?? null,
    assigneeEmail: t.assignee?.email ?? null,
  }));

  const matchedIds = new Set(
    evaluateFilterQuery(filter.query, enriched, ctx).map((m) => m.id)
  );
  const matchedTasks = data.tasks.filter((t) => matchedIds.has(t.id));

  return (
    <UnifiedTaskView
      viewKey={`filter:${filter.id}`}
      title={filter.name}
      subtitle={`Query: ${filter.query}`}
      icon={<Filter className="w-5 h-5" style={{ color: filter.color }} />}
      rootTasks={matchedTasks}
      showProjectBadge
    />
  );
}
