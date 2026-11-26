'use client';

import React, { useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FolderPlus, Hash } from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { UnifiedTaskView } from '@/components/views/UnifiedTaskView';
import { useUIStore } from '@/store/useUIStore';

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const { data } = useWorkspace();
  const { setActiveTaskId, openProjectModal } = useUIStore();

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const deepTaskId = sp.get('task');
    if (deepTaskId) {
      setActiveTaskId(deepTaskId);
    }
  }, [setActiveTaskId]);

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-content-muted">
        Loading project...
      </div>
    );
  }

  const project = data.projects.find((p) => p.id === params.id);
  if (!project) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2 text-sm text-content-muted">
        <p>Project not found.</p>
        <Link href="/today" className="text-brand font-semibold hover:underline">
          Return to Today
        </Link>
      </div>
    );
  }

  const childProjects = data.projects.filter(
    (p) => p.parentId === project.id && !p.isArchived
  );
  const rootTasks = data.tasks.filter(
    (t) => t.projectId === project.id && !t.parentId
  );

  const subProjectBanner =
    childProjects.length > 0 ? (
      <div className="max-w-4xl mx-auto w-full px-4 sm:px-8 pt-4">
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-sidebar border border-line-subtle px-3.5 py-2 text-xs">
          <span className="font-semibold text-content-muted">Sub-projects:</span>
          {childProjects.map((cp) => (
            <Link
              key={cp.id}
              href={`/projects/${cp.id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-surface-card border border-line-subtle px-2.5 py-1 font-medium hover:border-brand transition"
            >
              <span>{cp.icon || '#'}</span>
              <span>{cp.name}</span>
            </Link>
          ))}
          <button
            type="button"
            onClick={() => openProjectModal({ parentId: project.id })}
            className="ml-auto inline-flex items-center gap-1 text-brand font-semibold hover:underline"
          >
            <FolderPlus className="w-3.5 h-3.5" /> Add sub-project
          </button>
        </div>
      </div>
    ) : null;

  return (
    <UnifiedTaskView
      viewKey={`project:${project.id}`}
      title={project.name}
      subtitle={
        project.isShared || project.members.length > 1
          ? `Shared · ${project.members.length} members`
          : undefined
      }
      icon={
        project.icon ? (
          <span className="text-lg">{project.icon}</span>
        ) : (
          <Hash className="w-5 h-5" style={{ color: project.color }} />
        )
      }
      rootTasks={rootTasks}
      activeProject={project}
      defaultGroupBy="section"
      showProjectBadge={false}
      bannerSlot={subProjectBanner}
    />
  );
}
