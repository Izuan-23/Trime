import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { sendPushToUser } from '@/lib/push/sender';
import { ensureReminderSchedulerStarted } from '@/lib/push/scheduler';

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  ensureReminderSchedulerStarted();

  const result = await sendPushToUser(user.id, {
    title: '🔔 Trime Phone Notifications Active!',
    body: 'Reminders and due tasks will pop up right on your phone—even when Trime is closed.',
    url: '/today',
    tag: 'trime-test-push',
  });

  if (result.total === 0) {
    return NextResponse.json(
      { error: 'No subscribed device found. Enable Phone Notifications first.' },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, ...result });
}
