'use client';

import React, { useState } from 'react';
import {
  addDays,
  endOfDay,
  format,
  isBefore,
  isSameDay,
  startOfDay,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { UnifiedTaskView } from '@/components/views/UnifiedTaskView';

export default function UpcomingPage() {
  const { data } = useWorkspace();
  const today = startOfDay(new Date());
  const [stripStart, setStripStart] = useState(today);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-content-muted">
        Loading Upcoming...
      </div>
    );
  }

  const stripDays = Array.from({ length: 14 }).map((_, i) => addDays(stripStart, i));

  const upcomingTasks = data.tasks.filter((t) => {
    if (t.parentId || !t.dueDate) return false;
    const due = new Date(t.dueDate);
    if (selectedDate) {
      return isSameDay(due, selectedDate);
    }
    return due >= today || (isBefore(due, today) && !t.isCompleted);
  });

  const dateStripBanner = (
    <div className="border-b border-line-subtle bg-surface-sidebar/50 px-4 sm:px-8 py-3">
      <div className="max-w-5xl mx-auto space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <div className="font-bold text-sm">{format(stripStart, 'MMMM yyyy')}</div>
          <div className="flex items-center gap-1.5">
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="rounded-lg bg-brand-soft text-brand px-2.5 py-1 font-semibold"
              >
                Show all upcoming
              </button>
            )}
            <button
              type="button"
              onClick={() => setStripStart((d) => addDays(d, -7))}
              className="p-1 rounded-lg border border-line-subtle bg-surface-card hover:bg-surface-hover"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setStripStart(today);
                setSelectedDate(null);
              }}
              className="rounded-lg border border-line-subtle bg-surface-card hover:bg-surface-hover px-2.5 py-1 font-semibold"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setStripStart((d) => addDays(d, 7))}
              className="p-1 rounded-lg border border-line-subtle bg-surface-card hover:bg-surface-hover"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 14-Day Interactive Strip */}
        <div className="grid grid-cols-7 md:[grid-template-columns:repeat(14,minmax(0,1fr))] gap-1 overflow-x-auto">
          {stripDays.map((d) => {
            const count = data.tasks.filter(
              (t) =>
                !t.isCompleted &&
                !t.parentId &&
                t.dueDate &&
                new Date(t.dueDate) >= startOfDay(d) &&
                new Date(t.dueDate) <= endOfDay(d)
            ).length;
            const isSelected = Boolean(selectedDate && isSameDay(d, selectedDate));
            const isToday = isSameDay(d, today);

            return (
              <button
                key={d.toISOString()}
                type="button"
                onClick={() =>
                  setSelectedDate(isSelected ? null : d)
                }
                className={`flex flex-col items-center rounded-xl py-1.5 px-1 text-xs transition ${
                  isSelected
                    ? 'bg-brand text-white shadow-sm'
                    : isToday
                      ? 'bg-brand-soft text-brand font-bold'
                      : 'hover:bg-surface-hover text-content-primary'
                }`}
              >
                <span className="text-[10px] opacity-75">{format(d, 'EEE')}</span>
                <span className="font-bold text-sm leading-tight mt-0.5">{format(d, 'd')}</span>
                <span
                  className={`mt-1 w-1.5 h-1.5 rounded-full ${
                    count > 0
                      ? isSelected
                        ? 'bg-white'
                        : 'bg-brand'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <UnifiedTaskView
      viewKey="upcoming"
      title="Upcoming"
      subtitle={selectedDate ? format(selectedDate, 'EEEE, MMM d') : 'Rolling schedule'}
      icon={<CalendarDays className="w-5 h-5 text-[#884dff]" />}
      rootTasks={upcomingTasks}
      defaultGroupBy="dueDate"
      defaultDueDate={(selectedDate ?? addDays(today, 1)).toISOString()}
      showProjectBadge
      bannerSlot={dateStripBanner}
    />
  );
}
