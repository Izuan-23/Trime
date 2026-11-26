import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

const AVATAR_COLORS = ['#db4035', '#eb8909', '#299438', '#158fad', '#4073ff', '#884dff', '#af38eb'];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Name, valid email, and a password of at least 6 characters are required.' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          avatarColor,
          theme: 'trime-red',
        },
      });

      const inbox = await tx.project.create({
        data: {
          name: 'Inbox',
          color: '#246fe0',
          isInbox: true,
          sortOrder: 0,
          ownerId: createdUser.id,
          members: {
            create: { userId: createdUser.id, role: 'owner' },
          },
        },
      });

      const personal = await tx.project.create({
        data: {
          name: 'Personal',
          color: '#299438',
          icon: '🌱',
          isFavorite: true,
          sortOrder: 1,
          ownerId: createdUser.id,
          members: {
            create: { userId: createdUser.id, role: 'owner' },
          },
        },
      });

      await tx.label.createMany({
        data: [
          { name: 'focus', color: '#db4035', userId: createdUser.id, sortOrder: 0 },
          { name: 'quick', color: '#299438', userId: createdUser.id, sortOrder: 1 },
        ],
      });

      await tx.filter.create({
        data: {
          name: 'Priority 1 & Today',
          query: 'today & p1',
          color: '#db4035',
          isFavorite: true,
          userId: createdUser.id,
        },
      });

      await tx.task.createMany({
        data: [
          {
            title: 'Press Q anywhere to open Quick Add with natural language',
            description: 'Try typing `Review roadmap tomorrow at 10am #Personal @focus p1`!',
            priority: 1,
            dueDate: new Date(),
            projectId: inbox.id,
            creatorId: createdUser.id,
            sortOrder: 0,
          },
          {
            title: 'Explore List, Kanban Board, and Calendar views (press V)',
            priority: 2,
            dueDate: new Date(),
            projectId: personal.id,
            creatorId: createdUser.id,
            sortOrder: 1,
          },
        ],
      });

      return createdUser;
    });

    return NextResponse.json({
      id: user.id,
      name: user.name,
      email: user.email,
    });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Failed to register user.' }, { status: 500 });
  }
}
