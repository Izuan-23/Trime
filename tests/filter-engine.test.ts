import { describe, it, expect } from 'vitest';
import {
  evaluateFilterQuery,
  validateFilterQuery,
  FilterableTask,
  FilterEvalContext,
} from '@/lib/filters/engine';

const FIXED_NOW = new Date(2026, 10, 26, 10, 0, 0); // Nov 26, 2026

const SAMPLE_TASKS: FilterableTask[] = [
  {
    id: 't1',
    title: 'Ship API gateway',
    priority: 1,
    dueDate: new Date(2026, 10, 26, 14, 0, 0), // today
    isCompleted: false,
    projectId: 'p-work',
    projectName: 'Work',
    assigneeId: 'u-alex',
    assigneeName: 'Alex Rivera',
    labels: ['work', 'deep-focus'],
  },
  {
    id: 't2',
    title: 'Pay utility bill',
    priority: 2,
    dueDate: new Date(2026, 10, 24), // overdue
    isCompleted: false,
    projectId: 'p-personal',
    projectName: 'Personal',
    assigneeId: 'u-alex',
    labels: ['quick'],
  },
  {
    id: 't3',
    title: 'Wait on vendor contract',
    priority: 1,
    dueDate: new Date(2026, 10, 29), // in 3 days (within 7 days)
    isCompleted: false,
    projectId: 'p-work',
    projectName: 'Work',
    assigneeId: 'u-maya',
    assigneeName: 'Maya Chen',
    labels: ['work', 'waiting'],
  },
  {
    id: 't4',
    title: 'Organize garage shelves',
    priority: 4,
    dueDate: null, // no date
    isCompleted: false,
    projectId: 'p-personal',
    projectName: 'Personal',
    labels: [],
  },
  {
    id: 't5',
    title: 'Nested QA subtask',
    priority: 2,
    dueDate: new Date(2026, 10, 26),
    isCompleted: false,
    parentId: 't1', // subtask!
    projectId: 'p-sub',
    projectName: 'Launch',
    assigneeId: 'u-alex',
    labels: ['work'],
  },
];

const CTX: FilterEvalContext = {
  currentUserId: 'u-alex',
  currentUserName: 'Alex Rivera',
  now: FIXED_NOW,
  projectsByName: {
    work: 'p-work',
    personal: 'p-personal',
    launch: 'p-sub',
  },
  projectHierarchy: {
    'p-work': ['p-sub'],
  },
};

describe('Trime Boolean Filter Query Engine', () => {
  it('evaluates "today & p1"', () => {
    const res = evaluateFilterQuery('today & p1', SAMPLE_TASKS, CTX);
    expect(res.map((t) => t.id)).toEqual(['t1']);
  });

  it('evaluates "overdue | today" and parentheses grouping', () => {
    const res = evaluateFilterQuery('overdue | today', SAMPLE_TASKS, CTX);
    expect(res.map((t) => t.id)).toEqual(['t1', 't2', 't5']);

    const grouped = evaluateFilterQuery('(overdue | today) & !subtask', SAMPLE_TASKS, CTX);
    expect(grouped.map((t) => t.id)).toEqual(['t1', 't2']);
  });

  it('evaluates "@work & !@waiting"', () => {
    const res = evaluateFilterQuery('@work & !@waiting', SAMPLE_TASKS, CTX);
    expect(res.map((t) => t.id)).toEqual(['t1', 't5']);
  });

  it('evaluates "#Personal & no date"', () => {
    const res = evaluateFilterQuery('#Personal & no date', SAMPLE_TASKS, CTX);
    expect(res.map((t) => t.id)).toEqual(['t4']);
  });

  it('evaluates "7 days", "assigned to: me", "subtask", and "##Work" hierarchy', () => {
    const next7 = evaluateFilterQuery('7 days', SAMPLE_TASKS, CTX);
    expect(next7.map((t) => t.id)).toEqual(['t1', 't3', 't5']);

    const assignedMe = evaluateFilterQuery('assigned to: me & !subtask', SAMPLE_TASKS, CTX);
    expect(assignedMe.map((t) => t.id)).toEqual(['t1', 't2']);

    const subtasksOnly = evaluateFilterQuery('subtask', SAMPLE_TASKS, CTX);
    expect(subtasksOnly.map((t) => t.id)).toEqual(['t5']);

    const recursiveProj = evaluateFilterQuery('##Work', SAMPLE_TASKS, CTX);
    expect(recursiveProj.map((t) => t.id)).toEqual(['t1', 't3', 't5']);
  });

  it('validates syntax and catches unmatched parentheses', () => {
    expect(validateFilterQuery('(today | overdue) & p1').valid).toBe(true);
    expect(validateFilterQuery('(today | overdue & p1').valid).toBe(false);
    expect(validateFilterQuery('').valid).toBe(false);
  });
});
