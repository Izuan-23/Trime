import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { validateFilterQuery } from '@/lib/filters/engine';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const name = String(body.name || '').trim();
  const query = String(body.query || '').trim();

  if (!name || !query) {
    return NextResponse.json({ error: 'Filter name and query are required.' }, { status: 400 });
  }

  const check = validateFilterQuery(query);
  if (!check.valid) {
    return NextResponse.json({ error: check.error || 'Invalid filter query.' }, { status: 400 });
  }

  const filter = await prisma.filter.create({
    data: {
      name,
      query,
      color: body.color || '#dc4c3e',
      isFavorite: Boolean(body.isFavorite),
      userId: user.id,
    },
  });

  return NextResponse.json(filter);
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const id = String(body.id || '');
  if (!id) return NextResponse.json({ error: 'Missing filter id' }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (typeof body.name === 'string' && body.name.trim()) data.name = body.name.trim();
  if (typeof body.query === 'string' && body.query.trim()) {
    const check = validateFilterQuery(body.query);
    if (!check.valid) {
      return NextResponse.json({ error: check.error || 'Invalid query' }, { status: 400 });
    }
    data.query = body.query.trim();
  }
  if (typeof body.color === 'string') data.color = body.color;
  if (typeof body.isFavorite === 'boolean') data.isFavorite = body.isFavorite;

  const updated = await prisma.filter.update({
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
  if (!id) return NextResponse.json({ error: 'Missing filter id' }, { status: 400 });

  await prisma.filter.deleteMany({ where: { id, userId: user.id } });
  return NextResponse.json({ ok: true });
}
