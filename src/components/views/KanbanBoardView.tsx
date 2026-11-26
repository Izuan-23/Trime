'use client';

import React, { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Check,
  Plus,
  Calendar,
  Repeat,
  Clock,
  Target,
  GitBranch,
  MessageSquare,
  FolderPlus,
} from 'lucide-react';
import { TaskGroup } from '@/lib/view-helpers';
import { ProjectDTO, TaskDTO } from '@/types/trime';
import {
  useBulkTaskMutation,
  useCompleteTask,
  WORKSPACE_QUERY_KEY,
} from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';
import { TaskComposer } from '@/components/tasks/TaskComposer';

function KanbanCard({ task, allTasks }: { task: TaskDTO; allTasks: TaskDTO[] }) {
  const completeTask = useCompleteTask();
  const setActiveTaskId = useUIStore((s) => s.setActiveTaskId);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };

  const subs = allTasks.filter((t) => t.parentId === task.id);
  const subsDone = subs.filter((s) => s.isCompleted).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => setActiveTaskId(task.id)}
      className="group rounded-xl border border-line-strong bg-surface-card p-3 shadow-sm hover:border-brand/50 cursor-grab active:cursor-grabbing transition space-y-2"
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            completeTask.mutate({ id: task.id, completed: !task.isCompleted });
          }}
          className={`mt-0.5 w-4 h-4 rounded-full border-[1.75px] flex items-center justify-center shrink-0 ${
            task.isCompleted
              ? 'bg-content-muted border-content-muted text-white'
              : task.priority === 1
                ? 'border-[#dc4c3e] text-[#dc4c3e]'
                : task.priority === 2
                  ? 'border-[#eb8909] text-[#eb8909]'
                  : task.priority === 3
                    ? 'border-[#246fe0] text-[#246fe0]'
                    : 'border-content-muted'
          }`}
        >
          {task.isCompleted && <Check className="w-2.5 h-2.5 stroke-[3]" />}
        </button>

        <div className="flex-1 min-w-0">
          <p
            className={`text-sm font-medium leading-snug ${
              task.isCompleted ? 'line-through text-content-muted' : 'text-content-primary'
            }`}
          >
            {task.title}
          </p>
        </div>

        {task.assignee && (
          <span
            className="w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0"
            style={{ backgroundColor: task.assignee.avatarColor }}
            title={task.assignee.name}
          >
            {task.assignee.name[0]?.toUpperCase()}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-content-secondary pl-6">
        {subs.length > 0 && (
          <span className="inline-flex items-center gap-0.5">
            <GitBranch className="w-3 h-3" />
            {subsDone}/{subs.length}
          </span>
        )}
        {task.dueDate && (
          <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
            <Calendar className="w-3 h-3" />
            {format(new Date(task.dueDate), 'MMM d')}
            {task.recurrenceRule && <Repeat className="w-2.5 h-2.5 ml-0.5" />}
          </span>
        )}
        {task.durationMinutes && (
          <span className="inline-flex items-center gap-0.5 text-teal-600">
            <Clock className="w-3 h-3" />
            {task.durationMinutes}m
          </span>
        )}
        {task.deadline && (
          <span className="inline-flex items-center gap-0.5 text-rose-600">
            <Target className="w-3 h-3" />
            {format(new Date(task.deadline), 'MMM d')}
          </span>
        )}
        {task.comments.length > 0 && (
          <span className="inline-flex items-center gap-0.5 text-content-muted">
            <MessageSquare className="w-3 h-3" />
            {task.comments.length}
          </span>
        )}
        {task.labels.map((l) => (
          <span key={l.id} className="font-medium" style={{ color: l.color }}>
            @{l.name}
          </span>
        ))}
      </div>
    </div>
  );
}

function KanbanColumn({
  group,
  allTasks,
  activeProject,
}: {
  group: TaskGroup;
  allTasks: TaskDTO[];
  activeProject?: ProjectDTO | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: group.id });
  const [adding, setAdding] = useState(false);

  return (
    <div
      ref={setNodeRef}
      className={`w-72 sm:w-80 shrink-0 flex flex-col rounded-2xl bg-surface-sidebar/80 border p-3 max-h-[calc(100vh-145px)] transition ${
        isOver ? 'border-brand ring-2 ring-brand/20' : 'border-line-subtle'
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between px-1 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {group.accentColor && (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: group.accentColor }}
            />
          )}
          <h3 className="text-sm font-bold truncate">{group.title || 'Tasks'}</h3>
          <span className="rounded-full bg-surface-hover px-2 py-0.5 text-[11px] font-semibold text-content-muted">
            {group.tasks.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setAdding(true)}
          className="p-1 rounded-lg hover:bg-surface-hover text-content-secondary"
          title="Add task to column"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Cards Scroll Area */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
        <SortableContext
          items={group.tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {group.tasks.map((task) => (
            <KanbanCard key={task.id} task={task} allTasks={allTasks} />
          ))}
        </SortableContext>

        {adding ? (
          <TaskComposer
            defaultProjectId={group.dropMeta.projectId ?? activeProject?.id ?? null}
            defaultSectionId={group.dropMeta.sectionId ?? null}
            defaultDueDate={group.dropMeta.dueDate ?? null}
            compact
            onCancel={() => setAdding(false)}
            onCreated={() => setAdding(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="w-full flex items-center gap-1.5 rounded-xl py-2 px-2.5 text-xs font-semibold text-content-secondary hover:bg-surface-hover hover:text-brand transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add task
          </button>
        )}
      </div>
    </div>
  );
}

interface KanbanBoardViewProps {
  groups: TaskGroup[];
  allTasks: TaskDTO[];
  activeProject?: ProjectDTO | null;
}

export function KanbanBoardView({
  groups,
  allTasks,
  activeProject,
}: KanbanBoardViewProps) {
  const qc = useQueryClient();
  const bulkMutate = useBulkTaskMutation();
  const [addingSection, setAddingSection] = useState(false);
  const [sectionName, setSectionName] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const sourceGroup = groups.find((g) => g.tasks.some((t) => t.id === activeId));
    const destGroup =
      groups.find((g) => g.id === overId) ||
      groups.find((g) => g.tasks.some((t) => t.id === overId));

    if (!sourceGroup || !destGroup) return;

    if (sourceGroup.id === destGroup.id) {
      const oldIdx = sourceGroup.tasks.findIndex((t) => t.id === activeId);
      const newIdx = sourceGroup.tasks.findIndex((t) => t.id === overId);
      if (oldIdx === -1 || newIdx === -1 || oldIdx === newIdx) return;

      const reordered = arrayMove(sourceGroup.tasks, oldIdx, newIdx);
      bulkMutate.mutate({
        action: 'reorder',
        updates: reordered.map((t, idx) => ({ id: t.id, sortOrder: idx })),
      });
    } else {
      const movedTask = sourceGroup.tasks.find((t) => t.id === activeId);
      if (!movedTask) return;

      const destTasks = [...destGroup.tasks];
      const overIdx = destTasks.findIndex((t) => t.id === overId);
      const insertAt = overIdx >= 0 ? overIdx : destTasks.length;
      destTasks.splice(insertAt, 0, movedTask);

      bulkMutate.mutate({
        action: 'reorder',
        updates: destTasks.map((t, idx) =>
          t.id === activeId
            ? {
                id: t.id,
                sortOrder: idx,
                ...destGroup.dropMeta,
              }
            : { id: t.id, sortOrder: idx }
        ),
      });
    }
  }

  async function handleAddColumnSection(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject || !sectionName.trim()) return;
    await fetch(`/api/projects/${activeProject.id}/sections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: sectionName.trim() }),
    });
    setSectionName('');
    setAddingSection(false);
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragEnd={handleDragEnd}
    >
      <div className="flex items-start gap-4 overflow-x-auto px-4 sm:px-8 py-6 h-full">
        {groups.map((g) => (
          <KanbanColumn
            key={g.id}
            group={g}
            allTasks={allTasks}
            activeProject={activeProject}
          />
        ))}

        {activeProject && (
          <div className="w-72 shrink-0">
            {addingSection ? (
              <form
                onSubmit={handleAddColumnSection}
                className="rounded-2xl border border-line-strong bg-surface-card p-3 space-y-2"
              >
                <input
                  autoFocus
                  type="text"
                  value={sectionName}
                  onChange={(e) => setSectionName(e.target.value)}
                  placeholder="Column section name..."
                  className="w-full rounded-lg border border-line-strong bg-surface-base px-3 py-1.5 text-sm outline-none focus:border-brand"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-brand text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    Add section
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingSection(false)}
                    className="rounded-lg bg-surface-hover px-3 py-1.5 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingSection(true)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong py-3 text-xs font-semibold text-content-muted hover:text-brand hover:border-brand transition"
              >
                <FolderPlus className="w-4 h-4" />
                Add section column
              </button>
            )}
          </div>
        )}
      </div>
    </DndContext>
  );
}
