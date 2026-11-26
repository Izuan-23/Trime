import { format, startOfWeek, subDays, subWeeks } from 'date-fns';

export interface KarmaLevel {
  name: string;
  minPoints: number;
  nextPoints: number | null;
  color: string;
  badge: string;
}

export const KARMA_LEVELS: KarmaLevel[] = [
  { name: 'Beginner', minPoints: 0, nextPoints: 500, color: '#808080', badge: '🌱' },
  { name: 'Novice', minPoints: 500, nextPoints: 1500, color: '#299438', badge: '🌿' },
  { name: 'Intermediate', minPoints: 1500, nextPoints: 3000, color: '#158fad', badge: '⚡' },
  { name: 'Professional', minPoints: 3000, nextPoints: 5000, color: '#4073ff', badge: '🔷' },
  { name: 'Expert', minPoints: 5000, nextPoints: 7500, color: '#884dff', badge: '🔮' },
  { name: 'Master', minPoints: 7500, nextPoints: 10000, color: '#eb8909', badge: '🔥' },
  { name: 'Grandmaster', minPoints: 10000, nextPoints: 20000, color: '#dc4c3e', badge: '👑' },
  { name: 'Enlightened', minPoints: 20000, nextPoints: null, color: '#eab308', badge: '✨' },
];

export function getKarmaLevel(points: number): KarmaLevel & { progressPercent: number } {
  let current = KARMA_LEVELS[0];
  for (const lvl of KARMA_LEVELS) {
    if (points >= lvl.minPoints) {
      current = lvl;
    }
  }
  if (!current.nextPoints) {
    return { ...current, progressPercent: 100 };
  }
  const span = current.nextPoints - current.minPoints;
  const into = Math.max(0, points - current.minPoints);
  const progressPercent = Math.min(100, Math.round((into / span) * 100));
  return { ...current, progressPercent };
}

export function calculateCompletionKarmaDelta(priority: number, hitDailyGoalJustNow: boolean): number {
  // Higher priority awards slightly higher Karma
  const baseByPriority: Record<number, number> = {
    1: 15,
    2: 12,
    3: 10,
    4: 8,
  };
  const base = baseByPriority[priority] ?? 10;
  return base + (hitDailyGoalJustNow ? 25 : 0);
}

export function buildKarmaChartSeries(
  logs: Array<{ dateKey: string; tasksDone: number; points: number }>,
  dailyGoal: number,
  weeklyGoal: number,
  now: Date = new Date()
) {
  const byDate = new Map<string, { tasksDone: number; points: number }>();
  for (const log of logs) {
    const prev = byDate.get(log.dateKey) || { tasksDone: 0, points: 0 };
    byDate.set(log.dateKey, {
      tasksDone: prev.tasksDone + log.tasksDone,
      points: prev.points + log.points,
    });
  }

  // Last 7 days
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = subDays(now, i);
    const key = format(d, 'yyyy-MM-dd');
    const entry = byDate.get(key) || { tasksDone: 0, points: 0 };
    last7Days.push({
      dateKey: key,
      label: format(d, 'EEE'),
      tasksDone: entry.tasksDone,
      points: entry.points,
      goalMet: entry.tasksDone >= dailyGoal,
    });
  }

  // Last 4 weeks
  const last4Weeks = [];
  for (let w = 3; w >= 0; w--) {
    const weekStart = startOfWeek(subWeeks(now, w), { weekStartsOn: 1 });
    let totalDone = 0;
    let totalPoints = 0;
    for (let d = 0; d < 7; d++) {
      const dayKey = format(subDays(weekStart, -d), 'yyyy-MM-dd');
      const entry = byDate.get(dayKey);
      if (entry) {
        totalDone += entry.tasksDone;
        totalPoints += entry.points;
      }
    }
    last4Weeks.push({
      weekLabel: w === 0 ? 'This wk' : format(weekStart, 'MMM d'),
      tasksDone: totalDone,
      points: totalPoints,
      goalMet: totalDone >= weeklyGoal,
    });
  }

  return { last7Days, last4Weeks };
}
