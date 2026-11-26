import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Project not found' }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (typeof body.name === 'string' && body.name.trim() && !existing.isInbox) {
    data.name = body.name.trim();
  }
  if (typeof body.color === 'string') data.color = body.color;
  if ('icon' in body) data.icon = body.icon || null;
  if (typeof body.isFavorite === 'boolean') data.isFavorite = body.isFavorite;
  if (typeof body.isArchived === 'boolean' && !existing.isInbox) data.isArchived = body.isArchived;
  if (typeof body.isCollapsed === 'boolean') data.isCollapsed = body.isCollapsed;
  if ('parentId' in body && body.parentId !== id) data.parentId = body.parentId || null;
  if (typeof body.sortOrder === 'number') data.sortOrder = body.sortOrder;

  const updated = await prisma.project.update({
    where: { id },
    data,
    include: {
      sections: { orderBy: { sortOrder: 'asc' } },
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarColor: true } },
        },
      },
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing || existing.isInbox) {
    return NextResponse.json({ error: 'Cannot delete Inbox or missing project.' }, { status: 400 });
  }

  await prisma.project.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
