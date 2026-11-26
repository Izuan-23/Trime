import { describe, it, expect } from 'vitest';
import { parseTaskInput, detectAutocompleteTrigger } from '@/lib/nlp/parser';
import { isSameDay } from 'date-fns';

// Reference: Thursday, Nov 26, 2026 10:00:00 local
const FIXED_NOW = new Date(2026, 10, 26, 10, 0, 0);

describe('Trime NLP Task Input Parser', () => {
  it('parses today, tomorrow, and weekday with time ("next mon at 2pm")', () => {
    const r1 = parseTaskInput('Submit quarterly report today p1', { now: FIXED_NOW });
    expect(r1.cleanTitle).toBe('Submit quarterly report');
    expect(r1.priority).toBe(1);
    expect(r1.dueDate).not.toBeNull();
    expect(isSameDay(r1.dueDate!, new Date(2026, 10, 26))).toBe(true);
    expect(r1.hasTime).toBe(false);

    const r2 = parseTaskInput('Design sync next mon at 2pm #Work', { now: FIXED_NOW });
    expect(r2.cleanTitle).toBe('Design sync');
    expect(r2.projectName).toBe('Work');
    expect(r2.hasTime).toBe(true);
    expect(isSameDay(r2.dueDate!, new Date(2026, 10, 30))).toBe(true); // Monday Nov 30, 2026
    expect(r2.dueDate!.getHours()).toBe(14);
    expect(r2.dueDate!.getMinutes()).toBe(0);
  });

  it('parses recurring rules ("every day", "every 2 weeks", "every! 3 days")', () => {
    const standard = parseTaskInput('Standup meeting every day at 9:30am', { now: FIXED_NOW });
    expect(standard.cleanTitle).toBe('Standup meeting');
    expect(standard.recurrenceRule).toBe('every day');
    expect(standard.isStrictRecurrence).toBe(false);
    expect(standard.hasTime).toBe(true);
    expect(standard.dueDate!.getHours()).toBe(9);
    expect(standard.dueDate!.getMinutes()).toBe(30);

    const biweekly = parseTaskInput('Sprint retro tomorrow every 2 weeks', { now: FIXED_NOW });
    expect(biweekly.cleanTitle).toBe('Sprint retro');
    expect(biweekly.recurrenceRule).toBe('every 2 weeks');
    expect(biweekly.isStrictRecurrence).toBe(false);
    expect(isSameDay(biweekly.dueDate!, new Date(2026, 10, 27))).toBe(true);

    const strict = parseTaskInput('Water indoor plants every! 3 days', { now: FIXED_NOW });
    expect(strict.cleanTitle).toBe('Water indoor plants');
    expect(strict.recurrenceRule).toBe('every! 3 days');
    expect(strict.isStrictRecurrence).toBe(true);
  });

  it('parses #Project, /Section, multiple @labels, +Assignee, duration, and {deadline}', () => {
    const context = {
      now: FIXED_NOW,
      projects: [{ id: 'proj-1', name: 'Design Sprint' }],
      sections: [{ id: 'sec-1', name: 'In Progress' }],
      users: [{ id: 'u-2', name: 'Maya Chen' }],
    };

    const parsed = parseTaskInput(
      'Ship onboarding modal tomorrow #Design Sprint /In Progress @work @deep-focus +Maya Chen for 45m {dec 2} p2',
      context
    );

    expect(parsed.cleanTitle).toBe('Ship onboarding modal');
    expect(parsed.projectId).toBe('proj-1');
    expect(parsed.projectName).toBe('Design Sprint');
    expect(parsed.sectionId).toBe('sec-1');
    expect(parsed.sectionName).toBe('In Progress');
    expect(parsed.labels).toEqual(['work', 'deep-focus']);
    expect(parsed.assigneeId).toBe('u-2');
    expect(parsed.assigneeName).toBe('Maya Chen');
    expect(parsed.durationMinutes).toBe(45);
    expect(parsed.priority).toBe(2);
    expect(parsed.deadline).not.toBeNull();
    expect(isSameDay(parsed.deadline!, new Date(2026, 11, 2))).toBe(true);
    expect(parsed.tokens.length).toBe(9);
  });

  it('does not misidentify emails as @labels or URLs/fractions as /Sections', () => {
    const parsed = parseTaskInput('Email alex@trime.app about 2/5 progress at https://trime.app/docs', {
      now: FIXED_NOW,
    });
    expect(parsed.labels).toEqual([]);
    expect(parsed.sectionName).toBeNull();
    expect(parsed.cleanTitle).toBe('Email alex@trime.app about 2/5 progress at https://trime.app/docs');
  });

  it('detects live autocomplete triggers for #, /, @, and +', () => {
    const text = 'Write spec #Des';
    const trig = detectAutocompleteTrigger(text, text.length);
    expect(trig).toEqual({
      trigger: '#',
      query: 'Des',
      replaceStart: 11,
      replaceEnd: 15,
    });

    const lblText = 'Fix bug @ur';
    expect(detectAutocompleteTrigger(lblText, lblText.length)?.trigger).toBe('@');
    expect(detectAutocompleteTrigger(lblText, lblText.length)?.query).toBe('ur');
  });
});
