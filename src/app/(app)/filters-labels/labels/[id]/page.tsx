'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { Tag } from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { UnifiedTaskView } from '@/components/views/UnifiedTaskView';

export default function LabelDetailPage() {
  const params = useParams<{ id: string }>();
  const { data } = useWorkspace();

  if (!data) return null;

  const label = data.labels.find((l) => l.id === params.id);
  if (!label) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-content-muted">
        Label not found.
      </div>
    );
  }

  const tasksWithLabel = data.tasks.filter((t) =>
    t.labels.some((tl) => tl.id === label.id)
  );

  return (
    <UnifiedTaskView
      viewKey={`label:${label.id}`}
      title={`@${label.name}`}
      icon={<Tag className="w-5 h-5" style={{ color: label.color }} />}
      rootTasks={tasksWithLabel}
      showProjectBadge
    />
  );
}
