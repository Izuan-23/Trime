import { NextResponse } from 'next/server';
import { dispatchDueReminders } from '@/lib/push/scheduler';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const { searchParams } = new URL(req.url);
    const provided =
      searchParams.get('secret') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (provided !== secret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  await dispatchDueReminders();
  return NextResponse.json({ ok: true, checkedAt: new Date().toISOString() });
}
