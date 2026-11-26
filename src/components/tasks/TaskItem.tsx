'use client';

import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQueryClient } from '@tanstack/react-query';
import { format, isBefore, isSameDay, isTomorrow, startOfDay } from 'date-fns';
import {
  Check,
  GripVertical,
  Calendar,
  Repeat,
  Clock,
  Target,
  MessageSquare,
  Bell,
  GitBranch,
  ChevronRight,
  ChevronDown,
  MoreHorizontal,
  Plus,
  Copy,
  Link2,
  Trash2,
  CheckCheck,
} from 'lucide-react';
import { TaskDTO } from '@/types/trime';
import {
  useWorkspace,
  useCompleteTask,
  useUpdateTask,
  useDeleteTask,
  WORKSPACE_QUERY_KEY,
} from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';
import { TaskComposer } from '@/components/tasks/TaskComposer';

const PRIORITY_RING: Record<number, string> = {
  1: 'border-[#dc4c3e] bg-[#dc4c3e]/10 text-[#dc4c3e] hover:bg-[#dc4c3e]/20',
  2: 'border-[#eb8909] bg-[#eb8909]/10 text-[#eb8909] hover:bg-[#eb8909]/20',
  3: 'border-[#246fe0] bg-[#246fe0]/10 text-[#246fe0] hover:bg-[#246fe0]/20',
  4: 'border-content-muted/60 hover:border-content-primary text-content-secondary',
};

interface TaskItemProps {
  task: TaskDTO;
  allTasks: TaskDTO[];
  depth?: number;
  showProjectBadge?: boolean;
  sortable?: boolean;
}

export function TaskItem({
  task,
  allTasks,
  depth = 0,
  showProjectBadge = false,
  sortable = true,
}: TaskItemProps) {
  const qc = useQueryClient();
  const { data } = useWorkspace();
  const completeTask = useCompleteTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const {
    setActiveTaskId,
    selectedTaskIds,
    toggleSelectTask,
    pushToast,
  } = useUIStore();

  const [justPopped, setJustPopped] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: !sortable,
    data: { type: 'task', task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };

  const directSubtasks = allTasks
    .filter((t) => t.parentId === task.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const completedSubCount = directSubtasks.filter((s) => s.isCompleted).length;
  const isSelected = selectedTaskIds.includes(task.id);

  const project = data?.projects.find((p) => p.id === task.projectId);
  const section = project?.sections.find((s) => s.id === task.sectionId);

  const todayStart = startOfDay(new Date());
  const dueObj = task.dueDate ? new Date(task.dueDate) : null;
  const isOverdue = Boolean(dueObj && isBefore(startOfDay(dueObj), todayStart) && !task.isCompleted);
  const isDueToday = Boolean(dueObj && isSameDay(dueObj, todayStart));
  const isDueTomorrow = Boolean(dueObj && isTomorrow(dueObj));

  function formatDueChip(d: Date) {
    if (isSameDay(d, todayStart)) {
      return task.hasTime ? `Today ${format(d, 'h:mm a')}` : 'Today';
    }
    if (isTomorrow(d)) {
      return task.hasTime ? `Tomorrow ${format(d, 'h:mm a')}` : 'Tomorrow';
    }
    return format(d, task.hasTime ? 'MMM d, h:mm a' : 'MMM d');
  }

  function handleToggleComplete(e: React.MouseEvent) {
    e.stopPropagation();
    setJustPopped(true);
    setTimeout(() => setJustPopped(false), 260);
    completeTask.mutate({ id: task.id, completed: !task.isCompleted, mode: 'complete' });
  }

  async function handleDuplicate(e: React.MouseEvent) {
    e.stopPropagation();
    setMenuOpen(false);
    await fetch(`/api/tasks/${task.id}/duplicate`, { method: 'POST' });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({ message: `Duplicated "${task.title}"` });
  }

  function handleCopyLink(e: React.MouseEvent) {
    e.stopPropagation();
    setMenuOpen(false);
    const url = `${window.location.origin}/projects/${task.projectId}?task=${task.id}`;
    navigator.clipboard?.writeText(url);
    pushToast({ message: 'Task link copied to clipboard' });
  }

  return (
    <div ref={setNodeRef} style={style}>
      <div
        style={{ paddingLeft: `${depth * 24}px` }}
        onClick={(e) => {
          if (e.shiftKey || e.metaKey || e.ctrlKey) {
            e.preventDefault();
            toggleSelectTask(task.id);
            return;
          }
          setActiveTaskId(task.id);
        }}
        className={`group relative flex items-start gap-2.5 border-b border-line-subtle py-2.5 px-2 rounded-lg cursor-pointer transition ${
          isSelected
            ? 'bg-brand-soft/70 ring-1 ring-brand/40'
            : 'hover:bg-surface-hover/70'
        }`}
      >
        {/* Drag Handle + Multi-select */}
        <div
          className="flex items-center gap-1 pt-0.5 opacity-0 group-hover:opacity-100 transition shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {sortable && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="p-0.5 text-content-muted hover:text-content-primary cursor-grab active:cursor-grabbing"
              title="Drag to reorder"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </button>
          )}
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => toggleSelectTask(task.id)}
            title="Select for bulk actions (Shift+Click)"
            className="w-3.5 h-3.5 rounded accent-[#dc4c3e] cursor-pointer"
          />
        </div>

        {/* Subtask Collapse Chevron if has subtasks */}
        {directSubtasks.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              updateTask.mutate({ id: task.id, data: { isCollapsed: !task.isCollapsed } });
            }}
            className="mt-0.5 p-0.5 rounded hover:bg-surface-hover text-content-muted shrink-0"
          >
            {task.isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}

        {/* Priority Ring Checkbox */}
        <button
          type="button"
          onClick={handleToggleComplete}
          aria-label={`Complete "${task.title}"`}
          className={`mt-0.5 w-[18px] h-[18px] rounded-full border-[1.75px] flex items-center justify-center shrink-0 transition ${
            justPopped ? 'animate-check-pop' : ''
          } ${
            task.isCompleted
              ? 'bg-content-muted border-content-muted text-white'
              : PRIORITY_RING[task.priority] || PRIORITY_RING[4]
          }`}
        >
          <Check
            className={`w-3 h-3 stroke-[3] transition-opacity ${
              task.isCompleted ? 'opacity-100' : 'opacity-0 group-hover:opacity-75'
            }`}
          />
        </button>

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`text-sm leading-snug break-words ${
                task.isCompleted ? 'line-through text-content-muted' : 'text-content-primary'
              }`}
            >
              {task.title}
            </span>

            {/* Assignee Avatar */}
            {task.assignee && (
              <span
                title={`Assigned to ${task.assignee.name}`}
                className="w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                style={{ backgroundColor: task.assignee.avatarColor }}
              >
                {task.assignee.name[0]?.toUpperCase()}
              </span>
            )}
          </div>

          {task.description && (
            <p className="text-xs text-content-secondary line-clamp-1 mt-0.5">
              {task.description.replace(/[#*_`>-]/g, '').trim()}
            </p>
          )}

          {/* Metadata Row */}
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px]">
            {/* Subtasks Completion Progress (e.g. 2/4) */}
            {directSubtasks.length > 0 && (
              <span className="inline-flex items-center gap-1 text-content-secondary font-medium">
                <GitBranch className="w-3 h-3" />
                {completedSubCount}/{directSubtasks.length}
              </span>
            )}

            {/* Scheduled Date + Recurrence */}
            {dueObj && (
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  isOverdue
                    ? 'text-[#dc4c3e]'
                    : isDueToday
                      ? 'text-[#299438]'
                      : isDueTomorrow
                        ? 'text-[#eb8909]'
                        : 'text-purple-600 dark:text-purple-400'
                }`}
              >
                <Calendar className="w-3 h-3" />
                {formatDueChip(dueObj)}
                {task.recurrenceRule && (
                  <span title={task.recurrenceRule} className="inline-flex items-center">
                    <Repeat className="w-3 h-3 ml-0.5" />
                    {task.isStrictRecurrence && <span className="font-bold">!</span>}
                  </span>
                )}
              </span>
            )}

            {/* Duration */}
            {task.durationMinutes && (
              <span className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400 font-medium">
                <Clock className="w-3 h-3" />
                {task.durationMinutes >= 60 && task.durationMinutes % 60 === 0
                  ? `${task.durationMinutes / 60}h`
                  : `${task.durationMinutes}m`}
              </span>
            )}

            {/* Separate Hard Deadline */}
            {task.deadline && (
              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                <Target className="w-3 h-3" />
                {format(new Date(task.deadline), 'MMM d')}
              </span>
            )}

            {/* Labels */}
            {task.labels.map((l) => (
              <span
                key={l.id}
                className="inline-flex items-center gap-0.5 font-medium"
                style={{ color: l.color }}
              >
                @{l.name}
              </span>
            ))}

            {/* Comments Count */}
            {task.comments?.length > 0 && (
              <span className="inline-flex items-center gap-1 text-content-muted">
                <MessageSquare className="w-3 h-3" />
                {task.comments.length}
              </span>
            )}

            {/* Active Reminders */}
            {task.reminders?.some((r) => !r.isFired) && (
              <span className="inline-flex items-center gap-1 text-amber-600">
                <Bell className="w-3 h-3" />
              </span>
            )}

            {/* Project / Section Breadcrumb */}
            {showProjectBadge && project && (
              <span className="ml-auto inline-flex items-center gap-1 text-content-muted">
                <span>
                  {project.icon ? `${project.icon} ` : '#'}
                  {project.name}
                  {section ? ` / ${section.name}` : ''}
                </span>
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: project.color }}
                />
              </span>
            )}
          </div>
        </div>

        {/* Hover Actions */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="hidden group-hover:flex items-center gap-0.5 bg-surface-card/90 rounded-lg px-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => setAddingSubtask((v) => !v)}
            className="p-1 rounded hover:bg-surface-hover text-content-secondary"
            title="Add sub-task"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="p-1 rounded hover:bg-surface-hover text-content-secondary"
              title="More actions"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {menuOpen && (
              <div
                onMouseLeave={() => setMenuOpen(false)}
                className="absolute right-0 top-7 z-40 w-48 rounded-xl border border-line-strong bg-surface-elevated shadow-popover py-1 text-xs text-content-primary"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setAddingSubtask(true);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  <Plus className="w-3.5 h-3.5" /> Add sub-task
                </button>

                {task.recurrenceRule && !task.isCompleted && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      completeTask.mutate({
                        id: task.id,
                        completed: true,
                        mode: 'complete_forever',
                      });
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-emerald-600 text-left font-medium"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Complete forever
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDuplicate}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  <Copy className="w-3.5 h-3.5" /> Duplicate
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  <Link2 className="w-3.5 h-3.5" /> Copy link to task
                </button>

                <div className="my-1 border-t border-line-subtle" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    deleteTask.mutate(task.id);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-red-600 text-left"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete task
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inline Add Subtask Composer */}
      {addingSubtask && (
        <div style={{ paddingLeft: `${(depth + 1) * 24}px` }} className="py-2">
          <TaskComposer
            defaultProjectId={task.projectId}
            defaultSectionId={task.sectionId}
            parentId={task.id}
            compact
            onCancel={() => setAddingSubtask(false)}
            onCreated={() => setAddingSubtask(false)}
          />
        </div>
      )}

      {/* Recursive Subtask Tree */}
      {!task.isCollapsed &&
        directSubtasks.map((sub) => (
          <TaskItem
            key={sub.id}
            task={sub}
            allTasks={allTasks}
            depth={depth + 1}
            showProjectBadge={false}
            sortable={false}
          />
        ))}
    </div>
  );
}
