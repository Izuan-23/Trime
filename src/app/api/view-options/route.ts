import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const viewKey = String(body.viewKey || '').trim();
  if (!viewKey) return NextResponse.json({ error: 'Missing viewKey' }, { status: 400 });

  const pref = await prisma.viewPreference.upsert({
    where: {
      userId_viewKey: { userId: user.id, viewKey },
    },
    update: {
      ...(body.layout ? { layout: body.layout } : {}),
      ...(body.calendarMode ? { calendarMode: body.calendarMode } : {}),
      ...(body.groupBy ? { groupBy: body.groupBy } : {}),
      ...(body.sortBy ? { sortBy: body.sortBy } : {}),
      ...(body.sortOrder ? { sortOrder: body.sortOrder } : {}),
      ...(typeof body.filterQuery === 'string' ? { filterQuery: body.filterQuery } : {}),
      ...(typeof body.showCompleted === 'boolean' ? { showCompleted: body.showCompleted } : {}),
    },
    create: {
      userId: user.id,
      viewKey,
      layout: body.layout || 'list',
      calendarMode: body.calendarMode || 'week',
      groupBy: body.groupBy || 'none',
      sortBy: body.sortBy || 'manual',
      sortOrder: body.sortOrder || 'asc',
      filterQuery: body.filterQuery || '',
      showCompleted: Boolean(body.showCompleted),
    },
  });

  return NextResponse.json(pref);
}
