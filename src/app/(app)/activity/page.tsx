'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Activity,
  CheckCircle2,
  PlusCircle,
  Edit3,
  Trash2,
  MessageSquare,
  Share2,
  RotateCcw,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { ActivityLogDTO } from '@/types/trime';

const ACTION_BADGE: Record<string, { label: string; Icon: typeof Activity; color: string }> = {
  task_created: { label: 'added task', Icon: PlusCircle, color: 'text-[#246fe0]' },
  task_completed: { label: 'completed', Icon: CheckCircle2, color: 'text-[#299438]' },
  task_uncompleted: { label: 'reopened', Icon: RotateCcw, color: 'text-amber-500' },
  task_updated: { label: 'updated', Icon: Edit3, color: 'text-purple-500' },
  task_deleted: { label: 'deleted', Icon: Trash2, color: 'text-red-500' },
  comment_added: { label: 'commented on', Icon: MessageSquare, color: 'text-teal-500' },
  project_shared: { label: 'shared project', Icon: Share2, color: 'text-brand' },
  project_created: { label: 'created project', Icon: PlusCircle, color: 'text-brand' },
};

export default function ActivityLogPage() {
  const { data: ws } = useWorkspace();
  const [projectId, setProjectId] = useState('all');
  const [action, setAction] = useState('all');

  const { data: logs, isLoading } = useQuery<ActivityLogDTO[]>({
    queryKey: ['activity', projectId, action],
    queryFn: async () => {
      const res = await fetch(
        `/api/activity?projectId=${encodeURIComponent(projectId)}&action=${encodeURIComponent(action)}`
      );
      if (!res.ok) throw new Error('Failed to load activity');
      return res.json();
    },
  });

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="w-6 h-6 text-brand" />
            Activity Log
          </h1>
          <p className="text-xs text-content-secondary mt-0.5">
            Complete audit history across personal and shared projects.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 outline-none"
          >
            <option value="all">All projects</option>
            {ws?.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.icon ? `${p.icon} ` : '#'}
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 outline-none"
          >
            <option value="all">All actions</option>
            <option value="task_completed">Completed</option>
            <option value="task_created">Created</option>
            <option value="task_updated">Updated</option>
            <option value="comment_added">Comments</option>
            <option value="task_deleted">Deleted</option>
          </select>
        </div>
      </div>

      <div className="rounded-2xl border border-line-subtle bg-surface-card divide-y divide-line-subtle overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-content-muted">Loading activity...</div>
        ) : !logs || logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-content-muted">
            No matching activity events found.
          </div>
        ) : (
          logs.map((log) => {
            const meta = ACTION_BADGE[log.action] || {
              label: log.action,
              Icon: Activity,
              color: 'text-content-secondary',
            };
            const Icon = meta.Icon;

            return (
              <div
                key={log.id}
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm hover:bg-surface-hover/40 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: log.user.avatarColor }}
                  >
                    {log.user.name[0]?.toUpperCase()}
                  </span>
                  <Icon className={`w-4 h-4 shrink-0 ${meta.color}`} />
                  <div className="min-w-0">
                    <span className="font-semibold">{log.user.name}</span>{' '}
                    <span className="text-content-secondary">{meta.label}</span>{' '}
                    <span className="font-medium text-content-primary">
                      &ldquo;{log.entityName}&rdquo;
                    </span>
                    {log.project && (
                      <span className="ml-2 text-xs text-content-muted">
                        in {log.project.icon || '#'}
                        {log.project.name}
                      </span>
                    )}
                  </div>
                </div>

                <span className="text-xs text-content-muted shrink-0">
                  {format(new Date(log.createdAt), 'MMM d, h:mm a')}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
