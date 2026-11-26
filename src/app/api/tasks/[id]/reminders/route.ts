import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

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

  const reminder = await prisma.reminder.update({
    where: { id: reminderId },
    data: { isFired: true },
    include: { task: true },
  });

  await prisma.notification.create({
    data: {
      type: 'reminder_due',
      title: '⏰ Task Reminder',
      body: reminder.task.title,
      linkUrl: `/projects/${reminder.task.projectId}`,
      userId: user.id,
    },
  });

  return NextResponse.json({ ok: true, taskId });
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
