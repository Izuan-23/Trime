import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sendPushToUser } from '@/lib/push/sender';
import { ensureReminderSchedulerStarted } from '@/lib/push/scheduler';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (typeof body.title === 'string' && body.title.trim()) data.title = body.title.trim();
  if (typeof body.description === 'string') data.description = body.description;
  if ([1, 2, 3, 4].includes(Number(body.priority))) data.priority = Number(body.priority);
  if ('dueDate' in body) data.dueDate = body.dueDate ? new Date(body.dueDate) : null;
  if (typeof body.hasTime === 'boolean') data.hasTime = body.hasTime;
  if ('durationMinutes' in body) {
    data.durationMinutes = body.durationMinutes ? Number(body.durationMinutes) : null;
  }
  if ('deadline' in body) data.deadline = body.deadline ? new Date(body.deadline) : null;
  if ('recurrenceRule' in body) data.recurrenceRule = body.recurrenceRule || null;
  if (typeof body.isStrictRecurrence === 'boolean') data.isStrictRecurrence = body.isStrictRecurrence;
  if (typeof body.projectId === 'string') data.projectId = body.projectId;
  if ('sectionId' in body) data.sectionId = body.sectionId || null;
  if ('parentId' in body) data.parentId = body.parentId || null;
  if ('assigneeId' in body) data.assigneeId = body.assigneeId || null;
  if (typeof body.sortOrder === 'number') data.sortOrder = body.sortOrder;
  if (typeof body.isCollapsed === 'boolean') data.isCollapsed = body.isCollapsed;

  if (Array.isArray(body.labelIds)) {
    await prisma.taskLabel.deleteMany({ where: { taskId: id } });
    if (body.labelIds.length > 0) {
      await prisma.taskLabel.createMany({
        data: body.labelIds.map((labelId: string) => ({ taskId: id, labelId })),
      });
    }
  }

  const updated = await prisma.task.update({
    where: { id },
    data,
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
      reminders: { where: { userId: user.id }, orderBy: { remindAt: 'asc' } },
    },
  });

  await prisma.activityLog.create({
    data: {
      action: 'task_updated',
      entityType: 'task',
      entityId: updated.id,
      entityName: updated.title,
      projectId: updated.projectId,
      userId: user.id,
    },
  });

  // Auto-create a reminder if dueDate was updated with a specific time
  if (updated.dueDate && updated.hasTime && 'dueDate' in body) {
    ensureReminderSchedulerStarted();
    const existingSameRem = await prisma.reminder.findFirst({
      where: {
        taskId: updated.id,
        userId: updated.assigneeId || user.id,
        remindAt: updated.dueDate,
        isFired: false,
      },
    });
    if (!existingSameRem) {
      await prisma.reminder.create({
        data: {
          remindAt: updated.dueDate,
          taskId: updated.id,
          userId: updated.assigneeId || user.id,
        },
      });
    }
  }

  if (
    updated.assigneeId &&
    updated.assigneeId !== existing.assigneeId &&
    updated.assigneeId !== user.id
  ) {
    const linkUrl = `/projects/${updated.projectId}?task=${updated.id}`;
    await prisma.notification.create({
      data: {
        type: 'task_assigned',
        title: `${user.name} assigned you a task`,
        body: updated.title,
        linkUrl,
        userId: updated.assigneeId,
      },
    });
    void sendPushToUser(updated.assigneeId, {
      title: `${user.name} assigned you a task`,
      body: updated.title,
      url: linkUrl,
      tag: `trime-assign-${updated.id}`,
    });
  }

  return NextResponse.json({
    ...updated,
    labels: updated.labels.map((tl) => tl.label),
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  await prisma.task.delete({ where: { id } });

  await prisma.activityLog.create({
    data: {
      action: 'task_deleted',
      entityType: 'task',
      entityId: id,
      entityName: existing.title,
      projectId: existing.projectId,
      userId: user.id,
    },
  });

  return NextResponse.json({ ok: true });
}
