import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sendPushToUser } from '@/lib/push/sender';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: projectId } = await params;
  const body = await req.json();
  const email = String(body.email || '').trim().toLowerCase();
  const role = body.role === 'viewer' ? 'viewer' : 'editor';

  const invitee = await prisma.user.findUnique({ where: { email } });
  if (!invitee) {
    return NextResponse.json(
      { error: `No Trime user found with email "${email}".` },
      { status: 404 }
    );
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });

  const member = await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId, userId: invitee.id } },
    update: { role },
    create: { projectId, userId: invitee.id, role },
    include: {
      user: { select: { id: true, name: true, email: true, avatarColor: true } },
    },
  });

  await prisma.project.update({
    where: { id: projectId },
    data: { isShared: true },
  });

  if (invitee.id !== user.id) {
    const linkUrl = `/projects/${projectId}`;
    const bodyText = `You now have ${role} access to collaborate on #${project.name}.`;
    await prisma.notification.create({
      data: {
        type: 'share_invite',
        title: `${user.name} shared "${project.name}" with you`,
        body: bodyText,
        linkUrl,
        userId: invitee.id,
      },
    });
    void sendPushToUser(invitee.id, {
      title: `${user.name} shared "${project.name}" with you`,
      body: bodyText,
      url: linkUrl,
      tag: `trime-share-${projectId}`,
    });
  }

  await prisma.activityLog.create({
    data: {
      action: 'project_shared',
      entityType: 'project',
      entityId: project.id,
      entityName: project.name,
      metadata: JSON.stringify({ invited: invitee.email }),
      projectId: project.id,
      userId: user.id,
    },
  });

  return NextResponse.json(member);
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: projectId } = await params;
  const { searchParams } = new URL(req.url);
  const targetUserId = searchParams.get('userId');
  if (!targetUserId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 });

  await prisma.projectMember.deleteMany({
    where: { projectId, userId: targetUserId, NOT: { role: 'owner' } },
  });

  const remaining = await prisma.projectMember.count({ where: { projectId } });
  if (remaining <= 1) {
    await prisma.project.update({
      where: { id: projectId },
      data: { isShared: false },
    });
  }

  return NextResponse.json({ ok: true });
}
