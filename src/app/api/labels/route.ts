import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const name = String(body.name || '').trim().replace(/^@/, '');
  if (!name) return NextResponse.json({ error: 'Label name is required.' }, { status: 400 });

  const existing = await prisma.label.findUnique({
    where: { userId_name: { userId: user.id, name } },
  });
  if (existing) {
    return NextResponse.json({ error: 'Label already exists.' }, { status: 409 });
  }

  const label = await prisma.label.create({
    data: {
      name,
      color: body.color || '#808080',
      isFavorite: Boolean(body.isFavorite),
      userId: user.id,
    },
  });

  return NextResponse.json(label);
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const id = String(body.id || '');
  if (!id) return NextResponse.json({ error: 'Missing label id' }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (typeof body.name === 'string' && body.name.trim()) {
    data.name = body.name.trim().replace(/^@/, '');
  }
  if (typeof body.color === 'string') data.color = body.color;
  if (typeof body.isFavorite === 'boolean') data.isFavorite = body.isFavorite;

  const updated = await prisma.label.update({
    where: { id },
    data,
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing label id' }, { status: 400 });

  await prisma.label.deleteMany({ where: { id, userId: user.id } });
  return NextResponse.json({ ok: true });
}
