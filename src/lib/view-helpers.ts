import { format, isBefore, isSameDay, isTomorrow, startOfDay } from 'date-fns';
import {
  GroupByOption,
  LabelDTO,
  ProjectDTO,
  SectionDTO,
  SortByOption,
  TaskDTO,
  UserSummaryDTO,
  ViewPreferenceDTO,
} from '@/types/trime';
import { evaluateFilterQuery, FilterEvalContext } from '@/lib/filters/engine';

export interface TaskGroup {
  id: string;
  title: string;
  accentColor?: string;
  isOverdueGroup?: boolean;
  dropMeta: {
    sectionId?: string | null;
    dueDate?: string | null;
    priority?: 1 | 2 | 3 | 4;
    projectId?: string;
    assigneeId?: string | null;
  };
  tasks: TaskDTO[];
}

export function buildFilterEvalContext(
  currentUserId: string,
  projects: ProjectDTO[]
): FilterEvalContext {
  const projectsByName: Record<string, string> = {};
  const projectHierarchy: Record<string, string[]> = {};

  for (const p of projects) {
    projectsByName[p.name.toLowerCase()] = p.id;
    projectHierarchy[p.id] = [];
  }

  // Populate descendants for ##Project queries
  for (const p of projects) {
    let cursor = p.parentId;
    while (cursor && projectHierarchy[cursor]) {
      projectHierarchy[cursor].push(p.id);
      const parentObj = projects.find((x) => x.id === cursor);
      cursor = parentObj?.parentId ?? null;
    }
  }

  return {
    currentUserId,
    projectsByName,
    projectHierarchy,
  };
}

export function sortTasks(
  tasks: TaskDTO[],
  sortBy: SortByOption,
  sortOrder: 'asc' | 'desc'
): TaskDTO[] {
  const dir = sortOrder === 'desc' ? -1 : 1;
  return [...tasks].sort((a, b) => {
    // Completed tasks sink to bottom within a group
    if (a.isCompleted !== b.isCompleted) {
      return a.isCompleted ? 1 : -1;
    }

    switch (sortBy) {
      case 'priority':
        return (a.priority - b.priority) * dir || a.sortOrder - b.sortOrder;
      case 'dueDate': {
        if (!a.dueDate && !b.dueDate) return a.sortOrder - b.sortOrder;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return (new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()) * dir;
      }
      case 'deadline': {
        if (!a.deadline && !b.deadline) return a.sortOrder - b.sortOrder;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return (new Date(a.deadline).getTime() - new Date(b.deadline).getTime()) * dir;
      }
      case 'alphabetical':
        return a.title.localeCompare(b.title) * dir;
      case 'duration':
        return ((a.durationMinutes ?? 9999) - (b.durationMinutes ?? 9999)) * dir;
      case 'createdAt':
        return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
      case 'manual':
      default:
        return (a.sortOrder - b.sortOrder) * dir;
    }
  });
}

export function applyViewPreferencesAndGroup(params: {
  tasks: TaskDTO[];
  preference: ViewPreferenceDTO;
  currentUserId: string;
  projects: ProjectDTO[];
  labels: LabelDTO[];
  collaborators: UserSummaryDTO[];
  activeProject?: ProjectDTO | null;
  defaultGroupBy?: GroupByOption;
}): TaskGroup[] {
  const {
    tasks,
    preference,
    currentUserId,
    projects,
    collaborators,
    activeProject,
    defaultGroupBy = 'none',
  } = params;

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const sectionMap = new Map<string, SectionDTO>(
    projects.flatMap((p) => p.sections.map((s) => [s.id, s] as const))
  );

  // 1. Completed visibility
  let filtered = preference.showCompleted
    ? [...tasks]
    : tasks.filter((t) => !t.isCompleted);

  // 2. Inline View Filter Query
  if (preference.filterQuery.trim()) {
    try {
      const ctx = buildFilterEvalContext(currentUserId, projects);
      const enriched = filtered.map((t) => ({
        ...t,
        projectName: projectMap.get(t.projectId)?.name,
        sectionName: t.sectionId ? sectionMap.get(t.sectionId)?.name : null,
        assigneeName: t.assignee?.name ?? null,
        assigneeEmail: t.assignee?.email ?? null,
      }));
      const matchedIds = new Set(
        evaluateFilterQuery(preference.filterQuery, enriched, ctx).map((m) => m.id)
      );
      filtered = filtered.filter((t) => matchedIds.has(t.id));
    } catch {
      // Ignore transient incomplete inline filter syntax while typing
    }
  }

  // 3. Sort
  const sorted = sortTasks(filtered, preference.sortBy, preference.sortOrder);

  // Determine effective groupBy (Board requires columns so default 'none' becomes 'section' on project or 'priority' elsewhere)
  let groupBy: GroupByOption =
    preference.groupBy !== 'none' ? preference.groupBy : defaultGroupBy;
  if (preference.layout === 'board' && groupBy === 'none') {
    groupBy = activeProject ? 'section' : 'priority';
  }

  // 4. Group
  if (groupBy === 'section' && activeProject) {
    const groups: TaskGroup[] = [];
    const unsectioned = sorted.filter((t) => !t.sectionId);
    if (unsectioned.length > 0 || activeProject.sections.length === 0 || preference.layout === 'board') {
      groups.push({
        id: 'sec-none',
        title: activeProject.sections.length > 0 ? 'No section' : 'Tasks',
        dropMeta: { sectionId: null, projectId: activeProject.id },
        tasks: unsectioned,
      });
    }
    for (const sec of activeProject.sections) {
      groups.push({
        id: `sec-${sec.id}`,
        title: sec.name,
        dropMeta: { sectionId: sec.id, projectId: activeProject.id },
        tasks: sorted.filter((t) => t.sectionId === sec.id),
      });
    }
    return groups;
  }

  if (groupBy === 'priority') {
    const meta: Array<{ p: 1 | 2 | 3 | 4; label: string; color: string }> = [
      { p: 1, label: 'Priority 1', color: '#dc4c3e' },
      { p: 2, label: 'Priority 2', color: '#eb8909' },
      { p: 3, label: 'Priority 3', color: '#246fe0' },
      { p: 4, label: 'Priority 4', color: '#808080' },
    ];
    return meta
      .map((m) => ({
        id: `prio-${m.p}`,
        title: m.label,
        accentColor: m.color,
        dropMeta: { priority: m.p },
        tasks: sorted.filter((t) => t.priority === m.p),
      }))
      .filter((g) => preference.layout === 'board' || g.tasks.length > 0);
  }

  if (groupBy === 'dueDate') {
    const today = startOfDay(new Date());
    const overdue: TaskDTO[] = [];
    const byDateKey = new Map<string, { label: string; iso: string; list: TaskDTO[] }>();
    const noDate: TaskDTO[] = [];

    for (const t of sorted) {
      if (!t.dueDate) {
        noDate.push(t);
        continue;
      }
      const d = startOfDay(new Date(t.dueDate));
      if (isBefore(d, today) && !t.isCompleted) {
        overdue.push(t);
      } else {
        const key = format(d, 'yyyy-MM-dd');
        const label = isSameDay(d, today)
          ? `Today · ${format(d, 'EEE MMM d')}`
          : isTomorrow(d)
            ? `Tomorrow · ${format(d, 'EEE MMM d')}`
            : format(d, 'EEE, MMM d');
        const bucket = byDateKey.get(key) || { label, iso: d.toISOString(), list: [] };
        bucket.list.push(t);
        byDateKey.set(key, bucket);
      }
    }

    const groups: TaskGroup[] = [];
    if (overdue.length > 0) {
      groups.push({
        id: 'due-overdue',
        title: 'Overdue',
        accentColor: '#dc4c3e',
        isOverdueGroup: true,
        dropMeta: { dueDate: today.toISOString() },
        tasks: overdue,
      });
    }
    Array.from(byDateKey.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([key, val]) => {
        groups.push({
          id: `due-${key}`,
          title: val.label,
          dropMeta: { dueDate: val.iso },
          tasks: val.list,
        });
      });
    if (noDate.length > 0 || preference.layout === 'board') {
      groups.push({
        id: 'due-none',
        title: 'No date',
        dropMeta: { dueDate: null },
        tasks: noDate,
      });
    }
    return groups;
  }

  if (groupBy === 'project') {
    return projects
      .filter((p) => !p.isArchived)
      .map((p) => ({
        id: `proj-${p.id}`,
        title: `${p.icon ? p.icon + ' ' : '#'}${p.name}`,
        accentColor: p.color,
        dropMeta: { projectId: p.id },
        tasks: sorted.filter((t) => t.projectId === p.id),
      }))
      .filter((g) => g.tasks.length > 0);
  }

  if (groupBy === 'assignee') {
    const groups: TaskGroup[] = collaborators.map((u) => ({
      id: `usr-${u.id}`,
      title: u.name,
      accentColor: u.avatarColor,
      dropMeta: { assigneeId: u.id },
      tasks: sorted.filter((t) => t.assigneeId === u.id),
    }));
    groups.push({
      id: 'usr-none',
      title: 'Unassigned',
      dropMeta: { assigneeId: null },
      tasks: sorted.filter((t) => !t.assigneeId),
    });
    return groups.filter((g) => preference.layout === 'board' || g.tasks.length > 0);
  }

  if (groupBy === 'label') {
    const groups: TaskGroup[] = params.labels.map((l) => ({
      id: `lbl-${l.id}`,
      title: `@${l.name}`,
      accentColor: l.color,
      dropMeta: {},
      tasks: sorted.filter((t) => t.labels.some((tl) => tl.id === l.id)),
    }));
    const unlabeled = sorted.filter((t) => t.labels.length === 0);
    if (unlabeled.length > 0) {
      groups.push({
        id: 'lbl-none',
        title: 'No label',
        dropMeta: {},
        tasks: unlabeled,
      });
    }
    return groups.filter((g) => g.tasks.length > 0);
  }

  return [
    {
      id: 'default-group',
      title: '',
      dropMeta: activeProject ? { projectId: activeProject.id } : {},
      tasks: sorted,
    },
  ];
}
