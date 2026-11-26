'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isBefore, isSameDay, startOfDay } from 'date-fns';
import { Calendar, Inbox, Plus, CalendarDays, Menu } from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { data } = useWorkspace();
  const { mobileSidebarOpen, setMobileSidebarOpen, openQuickAdd } = useUIStore();

  const openTasks = data ? data.tasks.filter((t) => !t.isCompleted && !t.parentId) : [];
  const todayStart = startOfDay(new Date());

  const inboxProject = data?.projects.find((p) => p.isInbox && p.ownerId === data.user.id);
  const inboxCount = inboxProject
    ? openTasks.filter((t) => t.projectId === inboxProject.id).length
    : 0;

  const todayCount = openTasks.filter(
    (t) =>
      t.dueDate &&
      (isSameDay(new Date(t.dueDate), todayStart) ||
        isBefore(startOfDay(new Date(t.dueDate)), todayStart))
  ).length;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line-subtle bg-surface-elevated/95 backdrop-blur supports-[backdrop-filter]:bg-surface-elevated/85 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 items-center h-14 px-2">
        <Link
          href="/today"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition ${
            pathname === '/today' ? 'text-brand' : 'text-content-secondary'
          }`}
        >
          <span className="relative">
            <Calendar className="w-5 h-5" />
            {todayCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center">
                {todayCount > 99 ? '99+' : todayCount}
              </span>
            )}
          </span>
          <span>Today</span>
        </Link>

        <Link
          href="/inbox"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition ${
            pathname === '/inbox' ? 'text-brand' : 'text-content-secondary'
          }`}
        >
          <span className="relative">
            <Inbox className="w-5 h-5" />
            {inboxCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-surface-hover text-content-primary border border-line-strong text-[10px] font-bold flex items-center justify-center">
                {inboxCount > 99 ? '99+' : inboxCount}
              </span>
            )}
          </span>
          <span>Inbox</span>
        </Link>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => openQuickAdd()}
            aria-label="Quick Add Task"
            className="w-11 h-11 rounded-full bg-brand hover:bg-brand-hover active:scale-95 text-white shadow-md flex items-center justify-center transition"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>

        <Link
          href="/upcoming"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition ${
            pathname === '/upcoming' ? 'text-brand' : 'text-content-secondary'
          }`}
        >
          <CalendarDays className="w-5 h-5" />
          <span>Upcoming</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition ${
            mobileSidebarOpen ? 'text-brand' : 'text-content-secondary'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span>Browse</span>
        </button>
      </div>
    </nav>
  );
}
