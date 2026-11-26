import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  setHours,
  setMinutes,
  setSeconds,
  setMilliseconds,
  startOfDay,
} from 'date-fns';

export type RecurrenceFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'weekdays'
  | 'weekends';

export interface ParsedRecurrence {
  raw: string;
  isStrict: boolean; // true for "every!" (completion-anchored)
  frequency: RecurrenceFrequency;
  interval: number;
  byWeekdays?: number[]; // 0=Sun..6=Sat
}

const DOW_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  weds: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

export function parseRecurrenceRule(rule: string): ParsedRecurrence | null {
  const trimmed = rule.trim().toLowerCase();
  if (!trimmed) return null;

  if (trimmed === 'daily') {
    return { raw: rule, isStrict: false, frequency: 'daily', interval: 1 };
  }
  if (trimmed === 'weekly') {
    return { raw: rule, isStrict: false, frequency: 'weekly', interval: 1 };
  }
  if (trimmed === 'monthly') {
    return { raw: rule, isStrict: false, frequency: 'monthly', interval: 1 };
  }
  if (trimmed === 'yearly' || trimmed === 'annually') {
    return { raw: rule, isStrict: false, frequency: 'yearly', interval: 1 };
  }

  const prefixMatch = trimmed.match(/^every(!)?\s+(.+)$/i);
  if (!prefixMatch) return null;

  const isStrict = Boolean(prefixMatch[1]);
  const body = prefixMatch[2].trim();

  // Check weekday/weekend keywords
  if (/^(weekday|weekdays|workday|workdays)$/i.test(body)) {
    return { raw: rule, isStrict, frequency: 'weekdays', interval: 1, byWeekdays: [1, 2, 3, 4, 5] };
  }
  if (/^(weekend|weekends)$/i.test(body)) {
    return { raw: rule, isStrict, frequency: 'weekends', interval: 1, byWeekdays: [0, 6] };
  }

  // Check standard interval + unit: "day", "3 days", "2 weeks", "month", "year"
  const unitMatch = body.match(/^(?:(\d+)\s+)?(day|days|week|weeks|month|months|year|years)$/i);
  if (unitMatch) {
    const interval = unitMatch[1] ? Math.max(1, parseInt(unitMatch[1], 10)) : 1;
    const unit = unitMatch[2].toLowerCase();
    if (unit.startsWith('day')) return { raw: rule, isStrict, frequency: 'daily', interval };
    if (unit.startsWith('week')) return { raw: rule, isStrict, frequency: 'weekly', interval };
    if (unit.startsWith('month')) return { raw: rule, isStrict, frequency: 'monthly', interval };
    if (unit.startsWith('year')) return { raw: rule, isStrict, frequency: 'yearly', interval };
  }

  // Check explicit weekday list: "mon", "mon, wed, fri", "tue and thu"
  const parts = body
    .split(/(?:\s*,\s*|\s+and\s+|\s+)/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length > 0 && parts.every((p) => p in DOW_MAP)) {
    const byWeekdays = Array.from(new Set(parts.map((p) => DOW_MAP[p]))).sort((a, b) => a - b);
    return {
      raw: rule,
      isStrict,
      frequency: 'weekly',
      interval: 1,
      byWeekdays,
    };
  }

  return null;
}

function preserveTimeOfDay(targetDay: Date, sourceDate: Date | null, hasTime: boolean): Date {
  const cleanDay = startOfDay(targetDay);
  if (!hasTime || !sourceDate) return cleanDay;
  return setMilliseconds(
    setSeconds(
      setMinutes(setHours(cleanDay, sourceDate.getHours()), sourceDate.getMinutes()),
      0
    ),
    0
  );
}

function advanceOnce(anchor: Date, parsed: ParsedRecurrence): Date {
  if (parsed.byWeekdays && parsed.byWeekdays.length > 0) {
    // Advance at least 1 day until matching one of byWeekdays
    let cursor = addDays(startOfDay(anchor), 1);
    for (let i = 0; i < 14; i++) {
      if (parsed.byWeekdays.includes(cursor.getDay())) {
        return cursor;
      }
      cursor = addDays(cursor, 1);
    }
  }

  switch (parsed.frequency) {
    case 'daily':
      return addDays(anchor, parsed.interval);
    case 'weekly':
      return addWeeks(anchor, parsed.interval);
    case 'monthly':
      return addMonths(anchor, parsed.interval);
    case 'yearly':
      return addYears(anchor, parsed.interval);
    case 'weekdays': {
      let d = addDays(startOfDay(anchor), 1);
      while (d.getDay() === 0 || d.getDay() === 6) {
        d = addDays(d, 1);
      }
      return d;
    }
    case 'weekends': {
      let d = addDays(startOfDay(anchor), 1);
      while (d.getDay() !== 0 && d.getDay() !== 6) {
        d = addDays(d, 1);
      }
      return d;
    }
  }
}

export interface NextOccurrenceParams {
  rule: string;
  currentDueDate: Date | null;
  hasTime?: boolean;
  completedAt?: Date;
}

export function getNextOccurrence({
  rule,
  currentDueDate,
  hasTime = false,
  completedAt = new Date(),
}: NextOccurrenceParams): Date | null {
  const parsed = parseRecurrenceRule(rule);
  if (!parsed) return null;

  // Strict recurrence ("every!") always calculates relative to completion date
  if (parsed.isStrict) {
    const nextRaw = advanceOnce(startOfDay(completedAt), parsed);
    return preserveTimeOfDay(nextRaw, currentDueDate, hasTime);
  }

  // Standard schedule recurrence ("every ...") anchors to currentDueDate
  // If currentDueDate is in the past (overdue), keep stepping along schedule until strictly after today (or after currentDueDate if future)
  const anchorBase = currentDueDate ? startOfDay(currentDueDate) : startOfDay(completedAt);
  const todayStart = startOfDay(completedAt);

  let nextCandidate = advanceOnce(anchorBase, parsed);
  let safety = 0;
  while (nextCandidate <= todayStart && anchorBase < todayStart && safety < 500) {
    nextCandidate = advanceOnce(nextCandidate, parsed);
    safety++;
  }

  return preserveTimeOfDay(nextCandidate, currentDueDate, hasTime);
}

export interface RecurringCompletionResult {
  isCompleted: boolean;
  isCompletedForever: boolean;
  completedAt: Date | null;
  nextDueDate: Date | null;
}

export function resolveTaskCompletion(params: {
  recurrenceRule: string | null;
  currentDueDate: Date | null;
  hasTime?: boolean;
  mode?: 'complete' | 'complete_forever';
  now?: Date;
}): RecurringCompletionResult {
  const now = params.now ?? new Date();

  if (!params.recurrenceRule || params.mode === 'complete_forever') {
    return {
      isCompleted: true,
      isCompletedForever: Boolean(params.recurrenceRule && params.mode === 'complete_forever'),
      completedAt: now,
      nextDueDate: null,
    };
  }

  const nextDue = getNextOccurrence({
    rule: params.recurrenceRule,
    currentDueDate: params.currentDueDate,
    hasTime: params.hasTime,
    completedAt: now,
  });

  if (!nextDue) {
    return {
      isCompleted: true,
      isCompletedForever: false,
      completedAt: now,
      nextDueDate: null,
    };
  }

  return {
    isCompleted: false,
    isCompletedForever: false,
    completedAt: null,
    nextDueDate: nextDue,
  };
}
