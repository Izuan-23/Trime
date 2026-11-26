import { describe, it, expect } from 'vitest';
import { parseTaskInput } from '@/lib/nlp/parser';
import { resolveTaskCompletion } from '@/lib/recurrence/engine';
import { evaluateFilterQuery } from '@/lib/filters/engine';
import { buildKarmaChartSeries, getKarmaLevel, calculateCompletionKarmaDelta } from '@/lib/karma/engine';
import { serializeTasksToCSV, parseCSVRows } from '@/lib/csv-json';

describe('Trime End-to-End Domain Integration Suite', () => {
  it('connects NLP parsing -> Filter Query evaluation -> Recurrence rollover', () => {
    const now = new Date(2026, 10, 26, 9, 0, 0);
    const parsed = parseTaskInput(
      'Prepare sprint demo today at 3pm every! 3 days p1 #Sprint /Review @work @deep-focus +Maya 45m {nov 30}',
      {
        now,
        projects: [{ id: 'p-sprint', name: 'Sprint' }],
        sections: [{ id: 's-review', name: 'Review', projectId: 'p-sprint' }],
        users: [{ id: 'u-maya', name: 'Maya' }],
      }
    );

    expect(parsed.cleanTitle).toBe('Prepare sprint demo');
    expect(parsed.priority).toBe(1);
    expect(parsed.projectId).toBe('p-sprint');
    expect(parsed.sectionId).toBe('s-review');
    expect(parsed.assigneeId).toBe('u-maya');
    expect(parsed.durationMinutes).toBe(45);
    expect(parsed.isStrictRecurrence).toBe(true);
    expect(parsed.deadline).not.toBeNull();

    // Evaluate against complex boolean filter query
    const taskRecord = {
      id: 'task-100',
      title: parsed.cleanTitle,
      priority: parsed.priority!,
      dueDate: parsed.dueDate,
      deadline: parsed.deadline,
      recurrenceRule: parsed.recurrenceRule,
      isCompleted: false,
      projectId: parsed.projectId!,
      projectName: 'Sprint',
      sectionId: parsed.sectionId,
      sectionName: 'Review',
      assigneeId: parsed.assigneeId,
      assigneeName: 'Maya',
      labels: parsed.labels,
    };

    const matches = evaluateFilterQuery(
      'today & p1 & @work & !@waiting & has: deadline & recurring',
      [taskRecord],
      { currentUserId: 'u-alex', now }
    );
    expect(matches).toHaveLength(1);

    // Complete recurring task normally -> rolls forward 3 days from completion
    const completedLate = new Date(2026, 10, 28, 11, 0, 0);
    const nextState = resolveTaskCompletion({
      recurrenceRule: parsed.recurrenceRule,
      currentDueDate: parsed.dueDate,
      hasTime: parsed.hasTime,
      mode: 'complete',
      now: completedLate,
    });
    expect(nextState.isCompleted).toBe(false);
    expect(nextState.nextDueDate?.getDate()).toBe(1); // Dec 1 (Nov 28 + 3 days)
    expect(nextState.nextDueDate?.getHours()).toBe(15); // Preserves 3:00 PM
  });

  it('computes Karma levels, goal bonuses, and 7-day / 4-week chart series', () => {
    const level = getKarmaLevel(3420);
    expect(level.name).toBe('Professional');
    expect(level.progressPercent).toBeGreaterThan(0);

    const deltaNormal = calculateCompletionKarmaDelta(1, false);
    const deltaGoalHit = calculateCompletionKarmaDelta(1, true);
    expect(deltaGoalHit - deltaNormal).toBe(25);

    const charts = buildKarmaChartSeries(
      [{ dateKey: '2026-11-26', tasksDone: 6, points: 85 }],
      5,
      25,
      new Date(2026, 10, 26, 12, 0, 0)
    );
    expect(charts.last7Days).toHaveLength(7);
    expect(charts.last7Days[6].tasksDone).toBe(6);
    expect(charts.last7Days[6].goalMet).toBe(true);
    expect(charts.last4Weeks).toHaveLength(4);
  });

  it('round-trips tasks cleanly through CSV export and import parser', () => {
    const csv = serializeTasksToCSV([
      {
        title: 'Test CSV "Quoted", Commas',
        description: 'Multi-word **markdown**',
        priority: 1,
        dueDate: '2026-11-26T09:00:00.000Z',
        deadline: '2026-11-30T00:00:00.000Z',
        recurrenceRule: 'every day',
        durationMinutes: '30',
        project: 'Personal',
        section: 'Routines',
        labels: 'work;deep-focus',
        isCompleted: 'false',
      },
    ]);

    const rows = parseCSVRows(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('Test CSV "Quoted", Commas');
    expect(rows[0].priority).toBe('1');
    expect(rows[0].labels).toBe('work;deep-focus');
  });
});
