'use client';

import React from 'react';
import { Inbox } from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { UnifiedTaskView } from '@/components/views/UnifiedTaskView';

export default function InboxPage() {
  const { data } = useWorkspace();

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-content-muted">
        Loading Inbox...
      </div>
    );
  }

  const inbox = data.projects.find((p) => p.isInbox && p.ownerId === data.user.id) || data.projects[0];
  const rootTasks = data.tasks.filter((t) => t.projectId === inbox?.id && !t.parentId);

  return (
    <UnifiedTaskView
      viewKey={`project:${inbox?.id || 'inbox'}`}
      title="Inbox"
      icon={<Inbox className="w-5 h-5 text-[#246fe0]" />}
      rootTasks={rootTasks}
      activeProject={inbox}
      defaultGroupBy="section"
      showProjectBadge={false}
    />
  );
}
