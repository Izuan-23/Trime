import { NextResponse } from 'next/server';
import { format } from 'date-fns';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { resolveTaskCompletion } from '@/lib/recurrence/engine';
import { calculateCompletionKarmaDelta } from '@/lib/karma/engine';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const completed: boolean = body.completed !== false;
  const mode: 'complete' | 'complete_forever' =
    body.mode === 'complete_forever' ? 'complete_forever' : 'complete';

  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  const now = new Date();
  const dateKey = format(now, 'yyyy-MM-dd');

  if (!completed) {
    // Uncompleting task
    const uncompleted = await prisma.task.update({
      where: { id },
      data: {
        isCompleted: false,
        isCompletedForever: false,
        completedAt: null,
        ...(body.restoreDueDate !== undefined
          ? { dueDate: body.restoreDueDate ? new Date(body.restoreDueDate) : null }
          : {}),
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'task_uncompleted',
        entityType: 'task',
        entityId: uncompleted.id,
        entityName: uncompleted.title,
        projectId: uncompleted.projectId,
        userId: user.id,
      },
    });

    return NextResponse.json({ task: uncompleted, rolledOver: false, karmaDelta: 0 });
  }

  // Completing task (with recurrence awareness)
  const resolution = resolveTaskCompletion({
    recurrenceRule: existing.recurrenceRule,
    currentDueDate: existing.dueDate,
    hasTime: existing.hasTime,
    mode,
    now,
  });

  const updatedTask = await prisma.task.update({
    where: { id },
    data: {
      isCompleted: resolution.isCompleted,
      isCompletedForever: resolution.isCompletedForever,
      completedAt: resolution.completedAt,
      ...(resolution.nextDueDate ? { dueDate: resolution.nextDueDate } : {}),
    },
  });

  // If permanently completed, also complete direct open subtasks
  if (resolution.isCompleted) {
    await prisma.task.updateMany({
      where: { parentId: id, isCompleted: false },
      data: { isCompleted: true, completedAt: now },
    });
  }

  // Calculate Karma points & daily goal bonus
  const todayAgg = await prisma.karmaLog.aggregate({
    where: { userId: user.id, dateKey },
    _sum: { tasksDone: true },
  });
  const priorDoneToday = todayAgg._sum.tasksDone ?? 0;
  const newDoneToday = priorDoneToday + 1;
  const hitDailyGoalJustNow = priorDoneToday < user.dailyGoal && newDoneToday >= user.dailyGoal;
  const karmaDelta = calculateCompletionKarmaDelta(existing.priority, hitDailyGoalJustNow);

  await prisma.karmaLog.create({
    data: {
      dateKey,
      tasksDone: 1,
      points: karmaDelta,
      reason: hitDailyGoalJustNow ? 'daily_goal_bonus' : 'task_completed',
      userId: user.id,
    },
  });

  const nextStreak = hitDailyGoalJustNow ? user.currentDailyStreak + 1 : user.currentDailyStreak;
  await prisma.user.update({
    where: { id: user.id },
    data: {
      karmaPoints: { increment: karmaDelta },
      currentDailyStreak: nextStreak,
      bestDailyStreak: Math.max(user.bestDailyStreak, nextStreak),
    },
  });

  await prisma.activityLog.create({
    data: {
      action: 'task_completed',
      entityType: 'task',
      entityId: existing.id,
      entityName: existing.title,
      metadata: JSON.stringify({
        rolledOverTo: resolution.nextDueDate ? resolution.nextDueDate.toISOString() : null,
        completedForever: resolution.isCompletedForever,
      }),
      projectId: existing.projectId,
      userId: user.id,
    },
  });

  return NextResponse.json({
    task: updatedTask,
    rolledOver: Boolean(resolution.nextDueDate),
    previousDueDate: existing.dueDate ? existing.dueDate.toISOString() : null,
    nextDueDate: resolution.nextDueDate ? resolution.nextDueDate.toISOString() : null,
    karmaDelta,
  });
}
