import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const action = searchParams.get('action');

  // Include activities across projects the user owns or collaborates on
  const accessibleProjects = await prisma.project.findMany({
    where: {
      OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }],
    },
    select: { id: true },
  });
  const accessibleIds = accessibleProjects.map((p) => p.id);

  const logs = await prisma.activityLog.findMany({
    where: {
      OR: [{ userId: user.id }, { projectId: { in: accessibleIds } }],
      ...(projectId && projectId !== 'all' ? { projectId } : {}),
      ...(action && action !== 'all' ? { action } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarColor: true } },
      project: { select: { id: true, name: true, color: true, icon: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return NextResponse.json(logs);
}
