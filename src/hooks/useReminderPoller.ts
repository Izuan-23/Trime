'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useWorkspace, WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';
import { playCompletionSound } from '@/lib/sound';

export function useReminderPoller() {
  const { data } = useWorkspace();
  const qc = useQueryClient();
  const pushToast = useUIStore((s) => s.pushToast);
  const firedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!data?.tasks) return;

    const checkReminders = async () => {
      const now = Date.now();
      for (const task of data.tasks) {
        if (task.isCompleted) continue;
        for (const rem of task.reminders || []) {
          if (rem.isFired || firedIdsRef.current.has(rem.id)) continue;
          const dueMs = new Date(rem.remindAt).getTime();
          if (dueMs <= now) {
            firedIdsRef.current.add(rem.id);
            playCompletionSound(data.user.soundEnabled);
            pushToast({
              message: `⏰ Reminder: ${task.title}`,
            });
            await fetch(`/api/tasks/${task.id}/reminders`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reminderId: rem.id }),
            });
            qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
          }
        }
      }
    };

    checkReminders();
    const timer = setInterval(checkReminders, 20_000);
    return () => clearInterval(timer);
  }, [data?.tasks, data?.user?.soundEnabled, pushToast, qc]);
}
