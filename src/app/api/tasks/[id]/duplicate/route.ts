import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

async function cloneTaskTree(
  sourceTaskId: string,
  newParentId: string | null,
  creatorId: string,
  isRoot: boolean
): Promise<string> {
  const src = await prisma.task.findUnique({
    where: { id: sourceTaskId },
    include: { labels: true, subtasks: { orderBy: { sortOrder: 'asc' } } },
  });
  if (!src) throw new Error('Source task missing');

  const created = await prisma.task.create({
    data: {
      title: isRoot ? `${src.title} (Copy)` : src.title,
      description: src.description,
      priority: src.priority,
      dueDate: src.dueDate,
      hasTime: src.hasTime,
      durationMinutes: src.durationMinutes,
      deadline: src.deadline,
      recurrenceRule: src.recurrenceRule,
      isStrictRecurrence: src.isStrictRecurrence,
      sortOrder: src.sortOrder + 1,
      projectId: src.projectId,
      sectionId: src.sectionId,
      parentId: newParentId,
      creatorId,
      assigneeId: src.assigneeId,
      labels: {
        create: src.labels.map((tl) => ({ labelId: tl.labelId })),
      },
    },
  });

  for (const child of src.subtasks) {
    await cloneTaskTree(child.id, created.id, creatorId, false);
  }

  return created.id;
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const orig = await prisma.task.findUnique({ where: { id } });
  if (!orig) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  const newRootId = await cloneTaskTree(id, orig.parentId, user.id, true);

  await prisma.activityLog.create({
    data: {
      action: 'task_created',
      entityType: 'task',
      entityId: newRootId,
      entityName: `${orig.title} (Copy)`,
      projectId: orig.projectId,
      userId: user.id,
    },
  });

  return NextResponse.json({ id: newRootId });
}
