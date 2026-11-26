'use client';

import React from 'react';
import { useUIStore } from '@/store/useUIStore';
import { TaskComposer } from '@/components/tasks/TaskComposer';

export function QuickAddModal() {
  const { quickAddOpen, quickAddDefaults, closeQuickAdd } = useUIStore();

  if (!quickAddOpen) return null;

  return (
    <div
      onClick={closeQuickAdd}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 backdrop-blur-[1px] pt-[14vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl shadow-modal bg-surface-elevated"
      >
        <TaskComposer
          defaultProjectId={quickAddDefaults.projectId}
          defaultSectionId={quickAddDefaults.sectionId}
          defaultDueDate={quickAddDefaults.dueDate}
          parentId={quickAddDefaults.parentId ?? null}
          autoFocus
          onCancel={closeQuickAdd}
          onCreated={closeQuickAdd}
        />
      </div>
    </div>
  );
}
