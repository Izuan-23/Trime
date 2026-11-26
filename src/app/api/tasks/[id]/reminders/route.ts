import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sendPushToUser } from '@/lib/push/sender';
import { ensureReminderSchedulerStarted } from '@/lib/push/scheduler';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  ensureReminderSchedulerStarted();

  const { id: taskId } = await params;
  const body = await req.json();
  if (!body.remindAt) {
    return NextResponse.json({ error: 'remindAt is required.' }, { status: 400 });
  }

  const reminder = await prisma.reminder.create({
    data: {
      remindAt: new Date(body.remindAt),
      taskId,
      userId: user.id,
    },
  });

  return NextResponse.json(reminder);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: taskId } = await params;
  const body = await req.json();
  const reminderId = String(body.reminderId || '');
  if (!reminderId) return NextResponse.json({ error: 'Missing reminderId' }, { status: 400 });

  // Atomic check so scheduler & client poller never double-notify
  const claimed = await prisma.reminder.updateMany({
    where: { id: reminderId, isFired: false },
    data: { isFired: true },
  });

  if (claimed.count === 1) {
    const reminder = await prisma.reminder.findUnique({
      where: { id: reminderId },
      include: { task: true },
    });
    if (reminder) {
      const linkUrl = `/projects/${reminder.task.projectId}?task=${reminder.task.id}`;
      await prisma.notification.create({
        data: {
          type: 'reminder_due',
          title: '⏰ Task Reminder',
          body: reminder.task.title,
          linkUrl,
          userId: user.id,
        },
      });
      void sendPushToUser(user.id, {
        title: '⏰ Trime Reminder',
        body: reminder.task.title,
        url: linkUrl,
        tag: `trime-rem-${reminder.id}`,
      });
    }
  }

  return NextResponse.json({ ok: true, taskId, newlyFired: claimed.count === 1 });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const reminderId = searchParams.get('reminderId');
  if (!reminderId) return NextResponse.json({ error: 'Missing reminderId' }, { status: 400 });

  await prisma.reminder.deleteMany({
    where: { id: reminderId, userId: user.id },
  });

  return NextResponse.json({ ok: true });
}
