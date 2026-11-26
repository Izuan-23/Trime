import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const name = String(body.name || '').trim();
  if (!name) {
    return NextResponse.json({ error: 'Project name is required.' }, { status: 400 });
  }

  const maxSort = await prisma.project.aggregate({
    where: { ownerId: user.id },
    _max: { sortOrder: true },
  });

  const project = await prisma.project.create({
    data: {
      name,
      color: body.color || '#808080',
      icon: body.icon || null,
      isFavorite: Boolean(body.isFavorite),
      parentId: body.parentId || null,
      sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
      ownerId: user.id,
      members: {
        create: { userId: user.id, role: 'owner' },
      },
    },
    include: {
      sections: true,
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarColor: true } },
        },
      },
    },
  });

  if (body.defaultLayout && ['list', 'board', 'calendar'].includes(body.defaultLayout)) {
    await prisma.viewPreference.upsert({
      where: {
        userId_viewKey: { userId: user.id, viewKey: `project:${project.id}` },
      },
      update: { layout: body.defaultLayout },
      create: {
        userId: user.id,
        viewKey: `project:${project.id}`,
        layout: body.defaultLayout,
        groupBy: body.defaultLayout === 'board' ? 'section' : 'section',
      },
    });
  }

  await prisma.activityLog.create({
    data: {
      action: 'project_created',
      entityType: 'project',
      entityId: project.id,
      entityName: project.name,
      projectId: project.id,
      userId: user.id,
    },
  });

  return NextResponse.json(project);
}
