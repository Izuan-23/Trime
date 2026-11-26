import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: projectId } = await params;
  const body = await req.json();
  const name = String(body.name || '').trim();
  if (!name) return NextResponse.json({ error: 'Section name is required.' }, { status: 400 });

  const maxSort = await prisma.section.aggregate({
    where: { projectId },
    _max: { sortOrder: true },
  });

  const section = await prisma.section.create({
    data: {
      name,
      projectId,
      sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
    },
  });

  return NextResponse.json(section);
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const sectionId = String(body.sectionId || '');
  if (!sectionId) return NextResponse.json({ error: 'Missing sectionId' }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (typeof body.name === 'string' && body.name.trim()) data.name = body.name.trim();
  if (typeof body.isCollapsed === 'boolean') data.isCollapsed = body.isCollapsed;
  if (typeof body.sortOrder === 'number') data.sortOrder = body.sortOrder;

  const updated = await prisma.section.update({
    where: { id: sectionId },
    data,
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const sectionId = searchParams.get('sectionId');
  if (!sectionId) return NextResponse.json({ error: 'Missing sectionId' }, { status: 400 });

  await prisma.section.delete({ where: { id: sectionId } });
  return NextResponse.json({ ok: true });
}
