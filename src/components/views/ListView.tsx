'use client';

import React, { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragMoveEvent,
  DragStartEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { useQueryClient } from '@tanstack/react-query';
import { addDays, nextMonday, nextSaturday, startOfDay } from 'date-fns';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  CalendarClock,
  FolderPlus,
  Trash2,
} from 'lucide-react';
import { TaskGroup } from '@/lib/view-helpers';
import { ProjectDTO, TaskDTO } from '@/types/trime';
import { TaskItem } from '@/components/tasks/TaskItem';
import { TaskComposer } from '@/components/tasks/TaskComposer';
import { useBulkTaskMutation, WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';

function DroppableGroupContainer({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl transition ${isOver ? 'ring-2 ring-brand/30 bg-brand-soft/15' : ''}`}
    >
      {children}
    </div>
  );
}

interface ListViewProps {
  groups: TaskGroup[];
  allTasks: TaskDTO[];
  activeProject?: ProjectDTO | null;
  defaultDueDate?: string | null;
  showProjectBadge?: boolean;
}

export function ListView({
  groups,
  allTasks,
  activeProject,
  defaultDueDate,
  showProjectBadge = true,
}: ListViewProps) {
  const qc = useQueryClient();
  const bulkMutate = useBulkTaskMutation();

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [composerGroupId, setComposerGroupId] = useState<string | null>(null);
  const [rescheduleMenuOpen, setRescheduleMenuOpen] = useState(false);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');

  const [dragNestHint, setDragNestHint] = useState<'nest' | 'unnest' | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveDragId(String(event.active.id));
    setDragNestHint(null);
  }

  function handleDragMove(event: DragMoveEvent) {
    if (event.delta.x >= 38) {
      setDragNestHint('nest');
    } else if (event.delta.x <= -38) {
      setDragNestHint('unnest');
    } else {
      setDragNestHint(null);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over, delta } = event;
    setActiveDragId(null);
    setDragNestHint(null);

    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);

    const draggedTask = allTasks.find((t) => t.id === activeId);
    if (!draggedTask) return;

    // Horizontal drag right -> Nest as subtask under target/previous task!
    if (delta.x >= 38 && overId !== activeId) {
      const targetParent = allTasks.find((t) => t.id === overId);
      if (targetParent && targetParent.parentId !== activeId) {
        bulkMutate.mutate({
          action: 'reorder',
          updates: [
            {
              id: activeId,
              parentId: targetParent.id,
              projectId: targetParent.projectId,
              sectionId: targetParent.sectionId,
            },
          ],
        });
        return;
      }
    }

    // Horizontal drag left -> Un-nest to root level!
    if (delta.x <= -38 && draggedTask.parentId) {
      bulkMutate.mutate({
        action: 'reorder',
        updates: [{ id: activeId, parentId: null }],
      });
      return;
    }

    // Find source and destination groups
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
      // Cross-group move (updates sectionId / dueDate / priority / projectId / assigneeId)
      const destTasks = [...destGroup.tasks];
      const overIdx = destTasks.findIndex((t) => t.id === overId);
      const insertAt = overIdx >= 0 ? overIdx : destTasks.length;
      destTasks.splice(insertAt, 0, draggedTask);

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

  async function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject || !newSectionName.trim()) return;
    await fetch(`/api/projects/${activeProject.id}/sections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newSectionName.trim() }),
    });
    setNewSectionName('');
    setAddingSection(false);
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  async function handleDeleteSection(sectionId: string) {
    if (!activeProject) return;
    await fetch(`/api/projects/${activeProject.id}/sections?sectionId=${sectionId}`, {
      method: 'DELETE',
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  const today = startOfDay(new Date());

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
    >
      {activeDragId && dragNestHint && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#202020] text-white px-3.5 py-1 text-xs font-semibold shadow-modal">
          {dragNestHint === 'nest'
            ? '↳ Drop now to nest as sub-task'
            : '↰ Drop now to promote to top-level task'}
        </div>
      )}

      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 space-y-7">
        {groups.map((group) => {
          const isCollapsed = Boolean(collapsedGroups[group.id]);
          const sectionIdMatch = group.id.startsWith('sec-') && group.id !== 'sec-none'
            ? group.id.slice(4)
            : null;

          return (
            <DroppableGroupContainer key={group.id} id={group.id}>
              {group.title && (
                <div className="flex items-center justify-between border-b border-line-subtle pb-2 mb-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedGroups((prev) => ({
                        ...prev,
                        [group.id]: !prev[group.id],
                      }))
                    }
                    className="flex items-center gap-1.5 text-sm font-bold text-content-primary"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-content-muted" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-content-muted" />
                    )}
                    <span style={group.accentColor ? { color: group.accentColor } : undefined}>
                      {group.title}
                    </span>
                    <span className="text-xs font-normal text-content-muted ml-1">
                      {group.tasks.length}
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    {/* Bulk Reschedule Popover for Overdue Group */}
                    {group.isOverdueGroup && group.tasks.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setRescheduleMenuOpen((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand-soft transition"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Reschedule
                        </button>

                        {rescheduleMenuOpen && (
                          <div
                            onMouseLeave={() => setRescheduleMenuOpen(false)}
                            className="absolute right-0 top-8 z-40 w-48 rounded-xl border border-line-strong bg-surface-elevated shadow-popover py-1.5 text-xs"
                          >
                            {[
                              { label: 'Today', date: today },
                              { label: 'Tomorrow', date: addDays(today, 1) },
                              { label: 'This Weekend', date: nextSaturday(today) },
                              { label: 'Next Week', date: nextMonday(today) },
                            ].map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => {
                                  setRescheduleMenuOpen(false);
                                  bulkMutate.mutate({
                                    action: 'reschedule',
                                    ids: group.tasks.map((t) => t.id),
                                    dueDate: opt.date.toISOString(),
                                  });
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-surface-hover font-medium"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {sectionIdMatch && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSection(sectionIdMatch)}
                        className="p-1 rounded hover:bg-surface-hover text-content-muted hover:text-red-500"
                        title="Delete section"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!isCollapsed && (
                <div>
                  <SortableContext
                    items={group.tasks.map((t) => t.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {group.tasks.map((task) => (
                      <TaskItem
                        key={task.id}
                        task={task}
                        allTasks={allTasks}
                        showProjectBadge={showProjectBadge}
                      />
                    ))}
                  </SortableContext>

                  {!group.isOverdueGroup && (
                    <div className="pt-2">
                      {composerGroupId === group.id ? (
                        <TaskComposer
                          defaultProjectId={
                            group.dropMeta.projectId ?? activeProject?.id ?? null
                          }
                          defaultSectionId={group.dropMeta.sectionId ?? null}
                          defaultDueDate={group.dropMeta.dueDate ?? defaultDueDate ?? null}
                          onCancel={() => setComposerGroupId(null)}
                          onCreated={() => setComposerGroupId(null)}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setComposerGroupId(group.id)}
                          className="group flex items-center gap-2 py-1.5 px-2 text-sm text-content-secondary hover:text-brand transition"
                        >
                          <span className="w-5 h-5 rounded-full flex items-center justify-center text-brand group-hover:bg-brand group-hover:text-white transition">
                            <Plus className="w-4 h-4" />
                          </span>
                          <span>Add task</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </DroppableGroupContainer>
          );
        })}

        {/* Add Section Trigger on Project Pages */}
        {activeProject && (
          <div className="pt-2">
            {addingSection ? (
              <form onSubmit={handleCreateSection} className="flex items-center gap-2 max-w-sm">
                <input
                  autoFocus
                  type="text"
                  value={newSectionName}
                  onChange={(e) => setNewSectionName(e.target.value)}
                  placeholder="Name this section..."
                  className="flex-1 rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-sm outline-none focus:border-brand"
                />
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
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingSection(true)}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-dashed border-line-strong text-xs font-semibold text-content-muted hover:text-brand hover:border-brand/50 transition"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Add section
              </button>
            )}
          </div>
        )}
      </div>
    </DndContext>
  );
}
