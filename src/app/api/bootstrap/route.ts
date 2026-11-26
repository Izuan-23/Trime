import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
    where: {
      OR: [
        { ownerId: user.id },
        { members: { some: { userId: user.id } } },
      ],
    },
    include: {
      sections: { orderBy: { sortOrder: 'asc' } },
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarColor: true } },
        },
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });

  const projectIds = projects.map((p) => p.id);

  const [rawTasks, labels, filters, prefs, notifications, templates, allUsers] = await Promise.all([
    prisma.task.findMany({
      where: { projectId: { in: projectIds } },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatarColor: true } },
        labels: { include: { label: true } },
        comments: {
          include: {
            author: { select: { id: true, name: true, email: true, avatarColor: true } },
            attachments: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        reminders: {
          where: { userId: user.id },
          orderBy: { remindAt: 'asc' },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.label.findMany({
      where: { userId: user.id },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.filter.findMany({
      where: { userId: user.id },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.viewPreference.findMany({
      where: { userId: user.id },
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 35,
    }),
    prisma.projectTemplate.findMany({
      where: { OR: [{ userId: null }, { userId: user.id }] },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.user.findMany({
      select: { id: true, name: true, email: true, avatarColor: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const tasks = rawTasks.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    priority: t.priority as 1 | 2 | 3 | 4,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    hasTime: t.hasTime,
    durationMinutes: t.durationMinutes,
    deadline: t.deadline ? t.deadline.toISOString() : null,
    recurrenceRule: t.recurrenceRule,
    isStrictRecurrence: t.isStrictRecurrence,
    isCompleted: t.isCompleted,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    isCompletedForever: t.isCompletedForever,
    sortOrder: t.sortOrder,
    isCollapsed: t.isCollapsed,
    projectId: t.projectId,
    sectionId: t.sectionId,
    parentId: t.parentId,
    creatorId: t.creatorId,
    assigneeId: t.assigneeId,
    assignee: t.assignee,
    labels: t.labels.map((tl) => tl.label),
    comments: t.comments.map((c) => ({
      id: c.id,
      content: c.content,
      taskId: c.taskId,
      authorId: c.authorId,
      author: c.author,
      createdAt: c.createdAt.toISOString(),
      attachments: c.attachments.map((a) => ({
        id: a.id,
        fileName: a.fileName,
        fileUrl: a.fileUrl,
        mimeType: a.mimeType,
        fileSize: a.fileSize,
        createdAt: a.createdAt.toISOString(),
      })),
    })),
    reminders: t.reminders.map((r) => ({
      id: r.id,
      remindAt: r.remindAt.toISOString(),
      isFired: r.isFired,
      taskId: r.taskId,
    })),
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  const viewPreferences: Record<string, {
    viewKey: string;
    layout: string;
    calendarMode: string;
    groupBy: string;
    sortBy: string;
    sortOrder: string;
    filterQuery: string;
    showCompleted: boolean;
  }> = {};

  for (const p of prefs) {
    viewPreferences[p.viewKey] = {
      viewKey: p.viewKey,
      layout: p.layout,
      calendarMode: p.calendarMode,
      groupBy: p.groupBy,
      sortBy: p.sortBy,
      sortOrder: p.sortOrder,
      filterQuery: p.filterQuery,
      showCompleted: p.showCompleted,
    };
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarColor: user.avatarColor,
      theme: user.theme,
      soundEnabled: user.soundEnabled,
      karmaPoints: user.karmaPoints,
      dailyGoal: user.dailyGoal,
      weeklyGoal: user.weeklyGoal,
      currentDailyStreak: user.currentDailyStreak,
      bestDailyStreak: user.bestDailyStreak,
      currentWeeklyStreak: user.currentWeeklyStreak,
      bestWeeklyStreak: user.bestWeeklyStreak,
      vacationMode: user.vacationMode,
      sidebarWidth: user.sidebarWidth,
    },
    projects,
    tasks,
    labels,
    filters,
    viewPreferences,
    notifications: notifications.map((n) => ({
      ...n,
      createdAt: n.createdAt.toISOString(),
    })),
    templates,
    collaborators: allUsers,
  });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (typeof body.theme === 'string') data.theme = body.theme;
  if (typeof body.soundEnabled === 'boolean') data.soundEnabled = body.soundEnabled;
  if (typeof body.dailyGoal === 'number') data.dailyGoal = Math.max(1, body.dailyGoal);
  if (typeof body.weeklyGoal === 'number') data.weeklyGoal = Math.max(1, body.weeklyGoal);
  if (typeof body.vacationMode === 'boolean') data.vacationMode = body.vacationMode;
  if (typeof body.sidebarWidth === 'number') data.sidebarWidth = Math.min(480, Math.max(210, body.sidebarWidth));
  if (typeof body.name === 'string' && body.name.trim()) data.name = body.name.trim();

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
  });

  return NextResponse.json({
    id: updated.id,
    theme: updated.theme,
    soundEnabled: updated.soundEnabled,
    dailyGoal: updated.dailyGoal,
    weeklyGoal: updated.weeklyGoal,
    vacationMode: updated.vacationMode,
    sidebarWidth: updated.sidebarWidth,
    name: updated.name,
  });
}
