import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { ensureReminderSchedulerStarted } from '@/lib/push/scheduler';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  ensureReminderSchedulerStarted();

  const count = await prisma.pushSubscription.count({
    where: { userId: user.id },
  });

  return NextResponse.json({
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '',
    subscribedCount: count,
    hasSubscription: count > 0,
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  ensureReminderSchedulerStarted();

  const body = await req.json();
  const endpoint = String(body?.endpoint || '').trim();
  const p256dh = String(body?.keys?.p256dh || '').trim();
  const auth = String(body?.keys?.auth || '').trim();

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: 'Invalid push subscription payload.' }, { status: 400 });
  }

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: { p256dh, auth, userId: user.id },
    create: { endpoint, p256dh, auth, userId: user.id },
  });

  const count = await prisma.pushSubscription.count({ where: { userId: user.id } });
  return NextResponse.json({ ok: true, subscribedCount: count });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let endpoint = '';
  try {
    const body = await req.json();
    endpoint = String(body?.endpoint || '').trim();
  } catch {
    // Allow empty body to clear all subscriptions for current user
  }

  if (endpoint) {
    await prisma.pushSubscription.deleteMany({
      where: { userId: user.id, endpoint },
    });
  } else {
    await prisma.pushSubscription.deleteMany({
      where: { userId: user.id },
    });
  }

  return NextResponse.json({ ok: true });
}
