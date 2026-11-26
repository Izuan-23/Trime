import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sendPushToUser } from '@/lib/push/sender';
import { ensureReminderSchedulerStarted } from '@/lib/push/scheduler';

const LABEL_COLORS = ['#dc4c3e', '#eb8909', '#299438', '#158fad', '#4073ff', '#884dff'];

async function resolveLabelIds(userId: string, labelNames?: string[], labelIds?: string[]): Promise<string[]> {
  const result = new Set<string>(labelIds || []);
  if (labelNames && labelNames.length > 0) {
    for (const rawName of labelNames) {
      const name = rawName.trim().replace(/^@/, '');
      if (!name) continue;
      let label = await prisma.label.findFirst({
        where: { userId, name: { equals: name } },
      });
      if (!label) {
        label = await prisma.label.create({
          data: {
            name,
            userId,
            color: LABEL_COLORS[Math.floor(Math.random() * LABEL_COLORS.length)],
          },
        });
      }
      result.add(label.id);
    }
  }
  return Array.from(result);
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const title = String(body.title || '').trim();
  if (!title) {
    return NextResponse.json({ error: 'Task title is required.' }, { status: 400 });
  }

  let projectId: string | undefined = body.projectId || undefined;
  if (!projectId) {
    const inbox = await prisma.project.findFirst({
      where: { ownerId: user.id, isInbox: true },
    });
    if (!inbox) {
      return NextResponse.json({ error: 'Inbox project not found.' }, { status: 400 });
    }
    projectId = inbox.id;
  }

  const resolvedLabelIds = await resolveLabelIds(user.id, body.labelNames, body.labelIds);

  const maxSort = await prisma.task.aggregate({
    where: { projectId, parentId: body.parentId ?? null, sectionId: body.sectionId ?? null },
    _max: { sortOrder: true },
  });
  const nextSortOrder = typeof body.sortOrder === 'number' ? body.sortOrder : (maxSort._max.sortOrder ?? -1) + 1;

  const task = await prisma.task.create({
    data: {
      id: typeof body.id === 'string' && body.id.length > 5 ? body.id : undefined,
      title,
      description: String(body.description || ''),
      priority: [1, 2, 3, 4].includes(Number(body.priority)) ? Number(body.priority) : 4,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      hasTime: Boolean(body.hasTime),
      durationMinutes: body.durationMinutes ? Number(body.durationMinutes) : null,
      deadline: body.deadline ? new Date(body.deadline) : null,
      recurrenceRule: body.recurrenceRule || null,
      isStrictRecurrence: Boolean(body.isStrictRecurrence),
      sortOrder: nextSortOrder,
      projectId,
      sectionId: body.sectionId || null,
      parentId: body.parentId || null,
      creatorId: user.id,
      assigneeId: body.assigneeId || null,
      labels: {
        create: resolvedLabelIds.map((labelId) => ({ labelId })),
      },
    },
    include: {
      assignee: { select: { id: true, name: true, email: true, avatarColor: true } },
      labels: { include: { label: true } },
      comments: {
        include: {
          author: { select: { id: true, name: true, email: true, avatarColor: true } },
          attachments: true,
        },
      },
      reminders: true,
    },
  });

  await prisma.activityLog.create({
    data: {
      action: 'task_created',
      entityType: 'task',
      entityId: task.id,
      entityName: task.title,
      projectId: task.projectId,
      userId: user.id,
    },
  });

  // Automatically schedule a push reminder whenever a task has a specific due time
  if (task.dueDate && task.hasTime) {
    ensureReminderSchedulerStarted();
    await prisma.reminder.create({
      data: {
        remindAt: task.dueDate,
        taskId: task.id,
        userId: task.assigneeId || user.id,
      },
    });
  }

  if (task.assigneeId && task.assigneeId !== user.id) {
    const linkUrl = `/projects/${task.projectId}?task=${task.id}`;
    await prisma.notification.create({
      data: {
        type: 'task_assigned',
        title: `${user.name} assigned you a task`,
        body: task.title,
        linkUrl,
        userId: task.assigneeId,
      },
    });
    void sendPushToUser(task.assigneeId, {
      title: `${user.name} assigned you a task`,
      body: task.title,
      url: linkUrl,
      tag: `trime-assign-${task.id}`,
    });
  }

  return NextResponse.json({
    ...task,
    labels: task.labels.map((tl) => tl.label),
  });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const action = String(body.action || '');

  // Drag & Drop batch reorder / reparent / section / dueDate update
  if (action === 'reorder' && Array.isArray(body.updates)) {
    await prisma.$transaction(
      body.updates.map((u: {
        id: string;
        sortOrder?: number;
        sectionId?: string | null;
        parentId?: string | null;
        projectId?: string;
        dueDate?: string | null;
        hasTime?: boolean;
        priority?: number;
      }) => {
        const data: Record<string, unknown> = {};
        if (typeof u.sortOrder === 'number') data.sortOrder = u.sortOrder;
        if ('sectionId' in u) data.sectionId = u.sectionId ?? null;
        if ('parentId' in u) data.parentId = u.parentId ?? null;
        if (u.projectId) data.projectId = u.projectId;
        if ('dueDate' in u) data.dueDate = u.dueDate ? new Date(u.dueDate) : null;
        if (typeof u.hasTime === 'boolean') data.hasTime = u.hasTime;
        if (typeof u.priority === 'number') data.priority = u.priority;
        return prisma.task.update({ where: { id: u.id }, data });
      })
    );
    return NextResponse.json({ ok: true });
  }

  const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
  if (ids.length === 0) {
    return NextResponse.json({ error: 'No task IDs provided.' }, { status: 400 });
  }

  if (action === 'reschedule') {
    const dueDate = body.dueDate ? new Date(body.dueDate) : null;
    await prisma.task.updateMany({
      where: { id: { in: ids } },
      data: { dueDate, hasTime: Boolean(body.hasTime) },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'priority') {
    const priority = [1, 2, 3, 4].includes(Number(body.priority)) ? Number(body.priority) : 4;
    await prisma.task.updateMany({
      where: { id: { in: ids } },
      data: { priority },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'move') {
    await prisma.task.updateMany({
      where: { id: { in: ids } },
      data: {
        projectId: body.projectId,
        sectionId: body.sectionId ?? null,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'assign') {
    await prisma.task.updateMany({
      where: { id: { in: ids } },
      data: { assigneeId: body.assigneeId ?? null },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'complete') {
    await prisma.task.updateMany({
      where: { id: { in: ids } },
      data: { isCompleted: true, completedAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete') {
    await prisma.task.deleteMany({
      where: { id: { in: ids } },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unsupported bulk action.' }, { status: 400 });
}
