'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  TaskDTO,
  ViewPreferenceDTO,
  WorkspaceBootstrapDTO,
} from '@/types/trime';
import { useUIStore } from '@/store/useUIStore';
import { playCompletionSound } from '@/lib/sound';
import { resolveTaskCompletion } from '@/lib/recurrence/engine';

export const WORKSPACE_QUERY_KEY = ['workspace'] as const;

export function useWorkspace() {
  return useQuery<WorkspaceBootstrapDTO>({
    queryKey: WORKSPACE_QUERY_KEY,
    queryFn: async () => {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load workspace');
      return res.json();
    },
  });
}

export interface CreateTaskPayload {
  id?: string;
  title: string;
  description?: string;
  priority?: 1 | 2 | 3 | 4;
  dueDate?: string | null;
  hasTime?: boolean;
  durationMinutes?: number | null;
  deadline?: string | null;
  recurrenceRule?: string | null;
  isStrictRecurrence?: boolean;
  projectId?: string | null;
  sectionId?: string | null;
  parentId?: string | null;
  assigneeId?: string | null;
  labelNames?: string[];
  labelIds?: string[];
}

export function useCreateTask() {
  const qc = useQueryClient();
  const pushToast = useUIStore((s) => s.pushToast);

  return useMutation({
    mutationFn: async (payload: CreateTaskPayload) => {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to create task');
      return (await res.json()) as TaskDTO;
    },
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: WORKSPACE_QUERY_KEY });
      const prev = qc.getQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY);
      if (!prev) return { prev };

      const inbox = prev.projects.find((p) => p.isInbox);
      const tempId = payload.id || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const matchedLabels = prev.labels.filter(
        (l) =>
          payload.labelIds?.includes(l.id) ||
          payload.labelNames?.some((n) => n.toLowerCase() === l.name.toLowerCase())
      );
      const assignee = payload.assigneeId
        ? prev.collaborators.find((u) => u.id === payload.assigneeId) || null
        : null;

      const optimisticTask: TaskDTO = {
        id: tempId,
        title: payload.title,
        description: payload.description || '',
        priority: payload.priority || 4,
        dueDate: payload.dueDate || null,
        hasTime: Boolean(payload.hasTime),
        durationMinutes: payload.durationMinutes ?? null,
        deadline: payload.deadline || null,
        recurrenceRule: payload.recurrenceRule || null,
        isStrictRecurrence: Boolean(payload.isStrictRecurrence),
        isCompleted: false,
        completedAt: null,
        isCompletedForever: false,
        sortOrder: prev.tasks.length + 1,
        isCollapsed: false,
        projectId: payload.projectId || inbox?.id || prev.projects[0]?.id || '',
        sectionId: payload.sectionId || null,
        parentId: payload.parentId || null,
        creatorId: prev.user.id,
        assigneeId: payload.assigneeId || null,
        assignee,
        labels: matchedLabels,
        comments: [],
        reminders: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      qc.setQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY, {
        ...prev,
        tasks: [...prev.tasks, optimisticTask],
      });

      return { prev, tempId };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(WORKSPACE_QUERY_KEY, ctx.prev);
    },
    onSuccess: (created, payload) => {
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
      pushToast({
        message: `Added "${created.title}"`,
        undoAction: {
          id: `undo-create-${created.id}`,
          label: `add "${created.title}"`,
          undo: async () => {
            await fetch(`/api/tasks/${created.id}`, { method: 'DELETE' });
            qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
          },
          redo: async () => {
            await fetch('/api/tasks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
          },
        },
      });
    },
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<TaskDTO> & { labelIds?: string[] };
    }) => {
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update task');
      return (await res.json()) as TaskDTO;
    },
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey: WORKSPACE_QUERY_KEY });
      const prev = qc.getQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY);
      if (!prev) return { prev };

      qc.setQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY, {
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const updatedLabels = data.labelIds
            ? prev.labels.filter((l) => data.labelIds!.includes(l.id))
            : t.labels;
          const updatedAssignee =
            'assigneeId' in data
              ? data.assigneeId
                ? prev.collaborators.find((u) => u.id === data.assigneeId) || null
                : null
              : t.assignee;
          return {
            ...t,
            ...data,
            labels: updatedLabels,
            assignee: updatedAssignee,
          };
        }),
      });

      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(WORKSPACE_QUERY_KEY, ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    },
  });
}

export function useCompleteTask() {
  const qc = useQueryClient();
  const pushToast = useUIStore((s) => s.pushToast);

  return useMutation({
    mutationFn: async ({
      id,
      completed = true,
      mode = 'complete',
    }: {
      id: string;
      completed?: boolean;
      mode?: 'complete' | 'complete_forever';
    }) => {
      const res = await fetch(`/api/tasks/${id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed, mode }),
      });
      if (!res.ok) throw new Error('Failed to complete task');
      return res.json();
    },
    onMutate: async ({ id, completed = true, mode = 'complete' }) => {
      await qc.cancelQueries({ queryKey: WORKSPACE_QUERY_KEY });
      const prev = qc.getQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY);
      if (!prev) return { prev };

      const target = prev.tasks.find((t) => t.id === id);
      if (completed && target) {
        playCompletionSound(prev.user.soundEnabled);
      }

      const nextTasks = prev.tasks.map((t) => {
        if (t.id !== id) {
          // Complete direct subtasks optimistically if non-recurring completion
          if (completed && t.parentId === id && (!target?.recurrenceRule || mode === 'complete_forever')) {
            return { ...t, isCompleted: true, completedAt: new Date().toISOString() };
          }
          return t;
        }
        if (!completed) {
          return { ...t, isCompleted: false, isCompletedForever: false, completedAt: null };
        }
        const res = resolveTaskCompletion({
          recurrenceRule: t.recurrenceRule,
          currentDueDate: t.dueDate ? new Date(t.dueDate) : null,
          hasTime: t.hasTime,
          mode,
        });
        return {
          ...t,
          isCompleted: res.isCompleted,
          isCompletedForever: res.isCompletedForever,
          completedAt: res.completedAt ? res.completedAt.toISOString() : null,
          dueDate: res.nextDueDate ? res.nextDueDate.toISOString() : t.dueDate,
        };
      });

      qc.setQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY, {
        ...prev,
        user: completed
          ? { ...prev.user, karmaPoints: prev.user.karmaPoints + 10 }
          : prev.user,
        tasks: nextTasks,
      });

      return { prev, target };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(WORKSPACE_QUERY_KEY, ctx.prev);
    },
    onSuccess: (data, vars, ctx) => {
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
      qc.invalidateQueries({ queryKey: ['karma'] });

      if (vars.completed !== false && ctx?.target) {
        const msg = data.rolledOver
          ? `Recurring task advanced (+${data.karmaDelta} Karma)`
          : `1 task completed (+${data.karmaDelta} Karma)`;
        pushToast({
          message: msg,
          type: 'karma',
          undoAction: {
            id: `undo-complete-${vars.id}-${Date.now()}`,
            label: `complete "${ctx.target.title}"`,
            undo: async () => {
              await fetch(`/api/tasks/${vars.id}/complete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  completed: false,
                  restoreDueDate: data.previousDueDate,
                }),
              });
              qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
            },
            redo: async () => {
              await fetch(`/api/tasks/${vars.id}/complete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ completed: true, mode: vars.mode || 'complete' }),
              });
              qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
            },
          },
        });
      }
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  const pushToast = useUIStore((s) => s.pushToast);
  const setActiveTaskId = useUIStore((s) => s.setActiveTaskId);

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete task');
      return res.json();
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: WORKSPACE_QUERY_KEY });
      const prev = qc.getQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY);
      if (!prev) return { prev };

      const deletedTask = prev.tasks.find((t) => t.id === id);
      if (useUIStore.getState().activeTaskId === id) {
        setActiveTaskId(null);
      }

      qc.setQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY, {
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id && t.parentId !== id),
      });

      return { prev, deletedTask };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(WORKSPACE_QUERY_KEY, ctx.prev);
    },
    onSuccess: (_data, _id, ctx) => {
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
      if (ctx?.deletedTask) {
        const snap = ctx.deletedTask;
        pushToast({
          message: `Deleted "${snap.title}"`,
          undoAction: {
            id: `undo-del-${snap.id}`,
            label: `delete "${snap.title}"`,
            undo: async () => {
              await fetch('/api/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  title: snap.title,
                  description: snap.description,
                  priority: snap.priority,
                  dueDate: snap.dueDate,
                  hasTime: snap.hasTime,
                  durationMinutes: snap.durationMinutes,
                  deadline: snap.deadline,
                  recurrenceRule: snap.recurrenceRule,
                  isStrictRecurrence: snap.isStrictRecurrence,
                  projectId: snap.projectId,
                  sectionId: snap.sectionId,
                  parentId: snap.parentId,
                  assigneeId: snap.assigneeId,
                  labelIds: snap.labels.map((l) => l.id),
                }),
              });
              qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
            },
          },
        });
      }
    },
  });
}

export function useBulkTaskMutation() {
  const qc = useQueryClient();
  const pushToast = useUIStore((s) => s.pushToast);
  const clearSelected = useUIStore((s) => s.clearSelectedTasks);

  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Bulk action failed');
      return res.json();
    },
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: WORKSPACE_QUERY_KEY });
      const prev = qc.getQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY);
      if (!prev) return { prev };

      const ids = new Set<string>((body.ids as string[]) || []);
      const action = body.action as string;

      let nextTasks = [...prev.tasks];

      if (action === 'reorder' && Array.isArray(body.updates)) {
        const updateMap = new Map(
          body.updates.map((u: { id: string } & Record<string, unknown>) => [u.id, u])
        );
        nextTasks = nextTasks.map((t) => {
          const u = updateMap.get(t.id);
          return u ? ({ ...t, ...u } as TaskDTO) : t;
        });
      } else if (action === 'reschedule') {
        nextTasks = nextTasks.map((t) =>
          ids.has(t.id)
            ? { ...t, dueDate: (body.dueDate as string | null) ?? null, hasTime: Boolean(body.hasTime) }
            : t
        );
      } else if (action === 'priority') {
        nextTasks = nextTasks.map((t) =>
          ids.has(t.id) ? { ...t, priority: body.priority as 1 | 2 | 3 | 4 } : t
        );
      } else if (action === 'move') {
        nextTasks = nextTasks.map((t) =>
          ids.has(t.id)
            ? {
                ...t,
                projectId: body.projectId as string,
                sectionId: (body.sectionId as string | null) ?? null,
              }
            : t
        );
      } else if (action === 'complete') {
        playCompletionSound(prev.user.soundEnabled);
        nextTasks = nextTasks.map((t) =>
          ids.has(t.id) ? { ...t, isCompleted: true, completedAt: new Date().toISOString() } : t
        );
      } else if (action === 'delete') {
        nextTasks = nextTasks.filter((t) => !ids.has(t.id));
      }

      qc.setQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY, {
        ...prev,
        tasks: nextTasks,
      });

      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(WORKSPACE_QUERY_KEY, ctx.prev);
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
      if (vars.action !== 'reorder') {
        clearSelected();
        const count = Array.isArray(vars.ids) ? vars.ids.length : 0;
        pushToast({ message: `Updated ${count} task${count === 1 ? '' : 's'}` });
      }
    },
  });
}

export function useViewPreference(viewKey: string, defaults?: Partial<ViewPreferenceDTO>) {
  const { data } = useWorkspace();
  const qc = useQueryClient();

  const saved = data?.viewPreferences?.[viewKey];
  const current: ViewPreferenceDTO = {
    viewKey,
    layout: saved?.layout ?? defaults?.layout ?? 'list',
    calendarMode: saved?.calendarMode ?? defaults?.calendarMode ?? 'week',
    groupBy: saved?.groupBy ?? defaults?.groupBy ?? 'none',
    sortBy: saved?.sortBy ?? defaults?.sortBy ?? 'manual',
    sortOrder: saved?.sortOrder ?? defaults?.sortOrder ?? 'asc',
    filterQuery: saved?.filterQuery ?? defaults?.filterQuery ?? '',
    showCompleted: saved?.showCompleted ?? defaults?.showCompleted ?? false,
  };

  const mutation = useMutation({
    mutationFn: async (patch: Partial<ViewPreferenceDTO>) => {
      const next = { ...current, ...patch, viewKey };
      const res = await fetch('/api/view-options', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error('Failed to save view preference');
      return res.json();
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: WORKSPACE_QUERY_KEY });
      const prev = qc.getQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY);
      if (!prev) return { prev };

      qc.setQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY, {
        ...prev,
        viewPreferences: {
          ...prev.viewPreferences,
          [viewKey]: { ...current, ...patch, viewKey },
        },
      });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(WORKSPACE_QUERY_KEY, ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    },
  });

  return { preference: current, updatePreference: mutation.mutate };
}

export function useUpdateUserSettings() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (patch: Record<string, unknown>) => {
      const res = await fetch('/api/bootstrap', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Failed to update user settings');
      return res.json();
    },
    onMutate: async (patch) => {
      if (typeof patch.theme === 'string') {
        localStorage.setItem('trime-theme', patch.theme);
        document.documentElement.setAttribute('data-theme', patch.theme);
        if (patch.theme === 'dark') {
          document.documentElement.setAttribute('data-mode', 'dark');
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.removeAttribute('data-mode');
          document.documentElement.classList.remove('dark');
        }
      }
      const prev = qc.getQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY);
      if (prev) {
        qc.setQueryData<WorkspaceBootstrapDTO>(WORKSPACE_QUERY_KEY, {
          ...prev,
          user: { ...prev.user, ...patch },
        });
      }
      return { prev };
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
      qc.invalidateQueries({ queryKey: ['karma'] });
    },
  });
}
