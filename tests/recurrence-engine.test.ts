import { describe, it, expect } from 'vitest';
import {
  parseRecurrenceRule,
  getNextOccurrence,
  resolveTaskCompletion,
} from '@/lib/recurrence/engine';
import { isSameDay } from 'date-fns';

describe('Trime Recurrence Engine', () => {
  it('parses standard and strict ("every!") recurrence rules', () => {
    const r1 = parseRecurrenceRule('every day');
    expect(r1).toMatchObject({ isStrict: false, frequency: 'daily', interval: 1 });

    const r2 = parseRecurrenceRule('every! 3 days');
    expect(r2).toMatchObject({ isStrict: true, frequency: 'daily', interval: 3 });

    const r3 = parseRecurrenceRule('every 2 weeks');
    expect(r3).toMatchObject({ isStrict: false, frequency: 'weekly', interval: 2 });

    const r4 = parseRecurrenceRule('every mon, wed, fri');
    expect(r4).toMatchObject({ isStrict: false, frequency: 'weekly', byWeekdays: [1, 3, 5] });
  });

  it('distinguishes schedule-anchored ("every") vs completion-anchored ("every!")', () => {
    // Task was due Nov 24, completed late on Nov 26
    const dueNov24 = new Date(2026, 10, 24, 9, 0, 0);
    const completedNov26 = new Date(2026, 10, 26, 15, 0, 0);

    // Schedule-anchored "every 4 days" from Nov 24 -> Nov 28 (preserves 9:00 AM)
    const nextStandard = getNextOccurrence({
      rule: 'every 4 days',
      currentDueDate: dueNov24,
      hasTime: true,
      completedAt: completedNov26,
    });
    expect(nextStandard).not.toBeNull();
    expect(isSameDay(nextStandard!, new Date(2026, 10, 28))).toBe(true);
    expect(nextStandard!.getHours()).toBe(9);

    // Completion-anchored "every! 4 days" from completion Nov 26 -> Nov 30!
    const nextStrict = getNextOccurrence({
      rule: 'every! 4 days',
      currentDueDate: dueNov24,
      hasTime: true,
      completedAt: completedNov26,
    });
    expect(nextStrict).not.toBeNull();
    expect(isSameDay(nextStrict!, new Date(2026, 10, 30))).toBe(true);
    expect(nextStrict!.getHours()).toBe(9);
  });

  it('rolls Friday weekday recurrence directly to Monday', () => {
    const friNov27 = new Date(2026, 10, 27);
    const next = getNextOccurrence({
      rule: 'every weekday',
      currentDueDate: friNov27,
      completedAt: friNov27,
    });
    expect(isSameDay(next!, new Date(2026, 10, 30))).toBe(true); // Monday
  });

  it('supports "Complete forever" vs normal rollover on recurring tasks', () => {
    const now = new Date(2026, 10, 26, 12, 0, 0);
    const rollover = resolveTaskCompletion({
      recurrenceRule: 'every day',
      currentDueDate: new Date(2026, 10, 26),
      mode: 'complete',
      now,
    });
    expect(rollover.isCompleted).toBe(false);
    expect(rollover.isCompletedForever).toBe(false);
    expect(isSameDay(rollover.nextDueDate!, new Date(2026, 10, 27))).toBe(true);

    const forever = resolveTaskCompletion({
      recurrenceRule: 'every day',
      currentDueDate: new Date(2026, 10, 26),
      mode: 'complete_forever',
      now,
    });
    expect(forever.isCompleted).toBe(true);
    expect(forever.isCompletedForever).toBe(true);
    expect(forever.nextDueDate).toBeNull();
  });
});
