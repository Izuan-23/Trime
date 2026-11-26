'use client';

import React from 'react';
import { format, isBefore, isSameDay, startOfDay } from 'date-fns';
import { Calendar, CheckCircle2 } from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { UnifiedTaskView } from '@/components/views/UnifiedTaskView';

export default function TodayPage() {
  const { data } = useWorkspace();

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-content-muted">
        Loading Today...
      </div>
    );
  }

  const today = startOfDay(new Date());

  const todayAndOverdueTasks = data.tasks.filter((t) => {
    if (t.parentId || !t.dueDate) return false;
    const due = startOfDay(new Date(t.dueDate));
    if (isSameDay(due, today)) return true;
    if (isBefore(due, today) && !t.isCompleted) return true;
    return false;
  });

  const openCount = todayAndOverdueTasks.filter((t) => !t.isCompleted).length;

  return (
    <UnifiedTaskView
      viewKey="today"
      title="Today"
      subtitle={`${format(today, 'EEE MMM d')} · ${openCount} task${openCount === 1 ? '' : 's'}`}
      icon={<Calendar className="w-5 h-5 text-[#299438]" />}
      rootTasks={todayAndOverdueTasks}
      defaultGroupBy="dueDate"
      defaultDueDate={today.toISOString()}
      showProjectBadge
      bannerSlot={
        openCount === 0 ? (
          <div className="max-w-4xl mx-auto px-4 sm:px-8 pt-8">
            <div className="rounded-2xl border border-line-subtle bg-surface-sidebar/60 p-6 flex items-center gap-3 text-sm text-content-secondary">
              <CheckCircle2 className="w-6 h-6 text-[#299438] shrink-0" />
              <div>
                <div className="font-bold text-content-primary">All clear for today!</div>
                <div className="text-xs">
                  Enjoy your evening or press <kbd className="font-mono px-1 bg-surface-hover rounded">Q</kbd> to capture what&apos;s next.
                </div>
              </div>
            </div>
          </div>
        ) : null
      }
    />
  );
}
