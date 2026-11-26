'use client';

import React, { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Clock } from 'lucide-react';
import { CalendarMode, ProjectDTO, TaskDTO } from '@/types/trime';
import { useUpdateTask } from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';

function DraggableCalendarChip({ task }: { task: TaskDTO }) {
  const setActiveTaskId = useUIStore((s) => s.setActiveTaskId);
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  };

  const borderByPrio: Record<number, string> = {
    1: 'border-l-[#dc4c3e] bg-[#dc4c3e]/10',
    2: 'border-l-[#eb8909] bg-[#eb8909]/10',
    3: 'border-l-[#246fe0] bg-[#246fe0]/10',
    4: 'border-l-content-muted bg-surface-sidebar',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={(e) => {
        e.stopPropagation();
        setActiveTaskId(task.id);
      }}
      className={`rounded-md border border-line-subtle border-l-[3px] px-2 py-1 text-[11px] font-medium cursor-grab active:cursor-grabbing truncate shadow-sm ${
        borderByPrio[task.priority] || borderByPrio[4]
      } ${task.isCompleted ? 'line-through opacity-55' : ''}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="truncate">{task.title}</span>
        {task.hasTime && task.dueDate && (
          <span className="text-[10px] text-content-muted shrink-0">
            {format(new Date(task.dueDate), 'HH:mm')}
          </span>
        )}
      </div>
    </div>
  );
}

function DroppableDayCell({
  dateIso,
  day,
  isCurrentMonth,
  isToday,
  tasks,
  minHeightClass,
  onQuickAddDate,
}: {
  dateIso: string;
  day: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  tasks: TaskDTO[];
  minHeightClass: string;
  onQuickAddDate: (iso: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `calday:${dateIso}` });

  return (
    <div
      ref={setNodeRef}
      onClick={() => onQuickAddDate(dateIso)}
      className={`group flex flex-col border-b border-r border-line-subtle p-2 transition cursor-pointer ${minHeightClass} ${
        isOver
          ? 'bg-brand-soft/40 ring-2 ring-inset ring-brand'
          : !isCurrentMonth
            ? 'bg-surface-sidebar/45 text-content-muted'
            : 'bg-surface-base hover:bg-surface-hover/40'
      }`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <span
          className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
            isToday ? 'bg-brand text-white' : ''
          }`}
        >
          {format(day, 'd')}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickAddDate(dateIso);
          }}
          className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-surface-hover text-content-muted"
          title="Add task on this date"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-1 overflow-y-auto flex-1">
        {tasks.map((t) => (
          <DraggableCalendarChip key={t.id} task={t} />
        ))}
      </div>
    </div>
  );
}

interface CalendarViewProps {
  tasks: TaskDTO[];
  mode: CalendarMode;
  activeProject?: ProjectDTO | null;
}

export function CalendarView({ tasks, mode, activeProject }: CalendarViewProps) {
  const updateTask = useUpdateTask();
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);

  const [cursorDate, setCursorDate] = useState(() => startOfDay(new Date()));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const today = startOfDay(new Date());

  const rangeStart =
    mode === 'week'
      ? startOfWeek(cursorDate, { weekStartsOn: 1 })
      : startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 1 });

  const rangeEnd =
    mode === 'week'
      ? endOfWeek(cursorDate, { weekStartsOn: 1 })
      : endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  const unscheduledTasks = tasks.filter((t) => !t.dueDate && !t.isCompleted);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const overId = String(over.id);

    if (overId.startsWith('calday:')) {
      const iso = overId.slice('calday:'.length);
      const dragged = tasks.find((t) => t.id === taskId);
      const nextDate = new Date(iso);
      if (dragged?.hasTime && dragged.dueDate) {
        const old = new Date(dragged.dueDate);
        nextDate.setHours(old.getHours(), old.getMinutes(), 0, 0);
      }
      updateTask.mutate({
        id: taskId,
        data: { dueDate: nextDate.toISOString() },
      });
    }
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex flex-col lg:flex-row h-full">
        {/* Main Calendar Grid */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Calendar Toolbar */}
          <div className="flex items-center justify-between px-4 sm:px-8 py-3 border-b border-line-subtle">
            <h2 className="text-base font-bold">{format(cursorDate, 'MMMM yyyy')}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCursorDate((d) => (mode === 'week' ? addWeeks(d, -1) : addMonths(d, -1)))
                }
                className="p-1.5 rounded-lg border border-line-subtle hover:bg-surface-hover"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(today)}
                className="rounded-lg border border-line-subtle px-3 py-1 text-xs font-semibold hover:bg-surface-hover"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setCursorDate((d) => (mode === 'week' ? addWeeks(d, 1) : addMonths(d, 1)))
                }
                className="p-1.5 rounded-lg border border-line-subtle hover:bg-surface-hover"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-line-subtle bg-surface-sidebar text-xs font-semibold text-content-secondary">
            {Array.from({ length: 7 }).map((_, i) => {
              const d = addDays(startOfWeek(today, { weekStartsOn: 1 }), i);
              return (
                <div key={i} className="px-2.5 py-2 border-r border-line-subtle">
                  {format(d, 'EEE')}
                </div>
              );
            })}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 flex-1 border-l border-line-subtle">
            {days.map((day) => {
              const iso = startOfDay(day).toISOString();
              const dayTasks = tasks.filter(
                (t) => t.dueDate && isSameDay(new Date(t.dueDate), day)
              );
              return (
                <DroppableDayCell
                  key={iso}
                  dateIso={iso}
                  day={day}
                  isCurrentMonth={isSameMonth(day, cursorDate)}
                  isToday={isSameDay(day, today)}
                  tasks={dayTasks}
                  minHeightClass={mode === 'week' ? 'min-h-[420px]' : 'min-h-[125px]'}
                  onQuickAddDate={(targetIso) =>
                    openQuickAdd({
                      projectId: activeProject?.id,
                      dueDate: targetIso,
                    })
                  }
                />
              );
            })}
          </div>
        </div>

        {/* Unscheduled Drag-to-Calendar Tray */}
        <aside className="w-full lg:w-64 border-t lg:border-t-0 lg:border-l border-line-subtle bg-surface-sidebar p-3.5 space-y-2.5 overflow-y-auto">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-content-muted">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Unscheduled
            </span>
            <span>{unscheduledTasks.length}</span>
          </div>
          <p className="text-[11px] text-content-muted">
            Drag any task onto a calendar day to schedule it instantly.
          </p>
          <div className="space-y-1.5">
            {unscheduledTasks.map((t) => (
              <DraggableCalendarChip key={t.id} task={t} />
            ))}
          </div>
        </aside>
      </div>
    </DndContext>
  );
}
