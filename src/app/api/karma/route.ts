import { NextResponse } from 'next/server';
import { format, subDays } from 'date-fns';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { buildKarmaChartSeries, getKarmaLevel, KARMA_LEVELS } from '@/lib/karma/engine';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const now = new Date();
  const minDateKey = format(subDays(now, 35), 'yyyy-MM-dd');

  const logs = await prisma.karmaLog.findMany({
    where: {
      userId: user.id,
      dateKey: { gte: minDateKey },
    },
    orderBy: { dateKey: 'asc' },
  });

  const level = getKarmaLevel(user.karmaPoints);
  const charts = buildKarmaChartSeries(logs, user.dailyGoal, user.weeklyGoal, now);
  const todayEntry = charts.last7Days[charts.last7Days.length - 1];
  const weekEntry = charts.last4Weeks[charts.last4Weeks.length - 1];

  return NextResponse.json({
    karmaPoints: user.karmaPoints,
    level,
    allLevels: KARMA_LEVELS,
    dailyGoal: user.dailyGoal,
    weeklyGoal: user.weeklyGoal,
    todayDone: todayEntry?.tasksDone ?? 0,
    weekDone: weekEntry?.tasksDone ?? 0,
    currentDailyStreak: user.currentDailyStreak,
    bestDailyStreak: user.bestDailyStreak,
    currentWeeklyStreak: user.currentWeeklyStreak,
    bestWeeklyStreak: user.bestWeeklyStreak,
    vacationMode: user.vacationMode,
    last7Days: charts.last7Days,
    last4Weeks: charts.last4Weeks,
  });
}
