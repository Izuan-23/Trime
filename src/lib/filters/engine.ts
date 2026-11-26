import { addDays, endOfDay, isBefore, isSameDay, startOfDay } from 'date-fns';
import { parseSimpleDateExpression } from '@/lib/nlp/parser';

export interface FilterableTask {
  id: string;
  title: string;
  description?: string;
  priority: number; // 1..4
  dueDate: Date | string | null;
  deadline?: Date | string | null;
  recurrenceRule?: string | null;
  isCompleted: boolean;
  parentId?: string | null;
  projectId: string;
  projectName?: string;
  sectionId?: string | null;
  sectionName?: string | null;
  assigneeId?: string | null;
  assigneeName?: string | null;
  assigneeEmail?: string | null;
  labels?: Array<{ name: string } | string>;
}

export interface FilterEvalContext {
  currentUserId: string;
  currentUserName?: string;
  now?: Date;
  /** Map of projectId -> array of descendant sub-project IDs for ##Project queries */
  projectHierarchy?: Record<string, string[]>;
  /** Lookup projectId by name */
  projectsByName?: Record<string, string>;
}

type Token =
  | { type: 'AND' }
  | { type: 'OR' }
  | { type: 'NOT' }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' }
  | { type: 'ATOM'; value: string };

type ASTNode =
  | { kind: 'OR'; left: ASTNode; right: ASTNode }
  | { kind: 'AND'; left: ASTNode; right: ASTNode }
  | { kind: 'NOT'; operand: ASTNode }
  | { kind: 'ATOM'; raw: string };

function tokenizeFilterQuery(query: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < query.length) {
    const ch = query[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '&') {
      tokens.push({ type: 'AND' });
      i++;
      continue;
    }
    if (ch === '|') {
      tokens.push({ type: 'OR' });
      i++;
      continue;
    }
    if (ch === '!') {
      tokens.push({ type: 'NOT' });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i++;
      continue;
    }

    // Read an atom until &, |, (, ), or standalone ! operator
    let buf = '';
    let inQuotes = false;
    while (i < query.length) {
      const c = query[i];
      if (c === '"') {
        inQuotes = !inQuotes;
        buf += c;
        i++;
        continue;
      }
      if (!inQuotes && (c === '&' || c === '|' || c === '(' || c === ')')) {
        break;
      }
      buf += c;
      i++;
    }

    const trimmed = buf.trim();
    if (trimmed) {
      // Also support word operators "and" / "or" inside atom if separated? Keep multi-word atoms like "no date", "7 days", "assigned to: me" intact!
      tokens.push({ type: 'ATOM', value: trimmed });
    }
  }

  return tokens;
}

class FilterParser {
  private pos = 0;
  constructor(private tokens: Token[]) {}

  parse(): ASTNode {
    if (this.tokens.length === 0) {
      return { kind: 'ATOM', raw: 'all' };
    }
    const expr = this.parseOr();
    if (this.pos < this.tokens.length) {
      throw new Error(`Unexpected token at position ${this.pos}`);
    }
    return expr;
  }

  private parseOr(): ASTNode {
    let left = this.parseAnd();
    while (this.peek()?.type === 'OR') {
      this.consume();
      const right = this.parseAnd();
      left = { kind: 'OR', left, right };
    }
    return left;
  }

  private parseAnd(): ASTNode {
    let left = this.parseNot();
    while (this.peek()?.type === 'AND') {
      this.consume();
      const right = this.parseNot();
      left = { kind: 'AND', left, right };
    }
    return left;
  }

  private parseNot(): ASTNode {
    if (this.peek()?.type === 'NOT') {
      this.consume();
      return { kind: 'NOT', operand: this.parseNot() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): ASTNode {
    const tok = this.peek();
    if (!tok) {
      throw new Error('Unexpected end of filter expression');
    }
    if (tok.type === 'LPAREN') {
      this.consume();
      const inner = this.parseOr();
      if (this.peek()?.type !== 'RPAREN') {
        throw new Error('Missing closing parenthesis ")"');
      }
      this.consume();
      return inner;
    }
    if (tok.type === 'ATOM') {
      this.consume();
      return { kind: 'ATOM', raw: tok.value };
    }
    throw new Error(`Unexpected operator in filter query`);
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }
}

function toDate(val: Date | string | null | undefined): Date | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

function getLabelNames(task: FilterableTask): string[] {
  if (!task.labels) return [];
  return task.labels.map((l) => (typeof l === 'string' ? l.toLowerCase() : l.name.toLowerCase()));
}

function stripQuotes(s: string): string {
  return s.replace(/^"(.*)"$/, '$1').trim();
}

function evaluateAtom(rawAtom: string, task: FilterableTask, ctx: FilterEvalContext): boolean {
  const atom = rawAtom.trim();
  const lower = atom.toLowerCase();
  const now = ctx.now ?? new Date();
  const todayStart = startOfDay(now);
  const due = toDate(task.dueDate);
  const deadline = toDate(task.deadline);

  if (lower === 'all' || lower === 'view all') return true;

  // Subtasks
  if (lower === 'subtask' || lower === 'subtasks') {
    return Boolean(task.parentId);
  }

  // Recurring
  if (lower === 'recurring') {
    return Boolean(task.recurrenceRule);
  }

  // Deadlines
  if (lower === 'has: deadline' || lower === 'deadline') {
    return Boolean(deadline);
  }
  if (lower === 'no deadline') {
    return !deadline;
  }

  // Dates
  if (lower === 'no date' || lower === 'no due date') {
    return !due;
  }
  if (lower === 'overdue' || lower === 'od') {
    return Boolean(due && isBefore(startOfDay(due), todayStart) && !task.isCompleted);
  }
  if (lower === 'today' || lower === 'tod') {
    return Boolean(due && isSameDay(due, todayStart));
  }
  if (lower === 'tomorrow' || lower === 'tmr' || lower === 'tom') {
    return Boolean(due && isSameDay(due, addDays(todayStart, 1)));
  }
  if (lower === 'yesterday') {
    return Boolean(due && isSameDay(due, addDays(todayStart, -1)));
  }

  // Rolling N days: "7 days", "next 7 days", "14 days"
  const nDaysMatch = lower.match(/^(?:next\s+)?(\d+)\s+days?$/);
  if (nDaysMatch) {
    if (!due) return false;
    const days = parseInt(nDaysMatch[1], 10);
    const windowEnd = endOfDay(addDays(todayStart, Math.max(0, days - 1)));
    return due >= todayStart && due <= windowEnd;
  }

  // Priority: p1..p4 or "priority 1".."priority 4"
  const prioMatch = lower.match(/^(?:p([1-4])|priority\s*([1-4]))$/);
  if (prioMatch) {
    const p = parseInt(prioMatch[1] || prioMatch[2], 10);
    return task.priority === p;
  }
  if (lower === 'no priority') {
    return task.priority === 4;
  }

  // Labels: @label or "no labels"
  if (lower === 'no labels' || lower === 'no label') {
    return getLabelNames(task).length === 0;
  }
  if (atom.startsWith('@')) {
    const targetLabel = stripQuotes(atom.slice(1)).toLowerCase();
    return getLabelNames(task).includes(targetLabel);
  }

  // Projects: ##Project (recursive with subprojects) or #Project
  if (atom.startsWith('##')) {
    const projName = stripQuotes(atom.slice(2)).toLowerCase();
    const matchedProjId = ctx.projectsByName?.[projName];
    if (matchedProjId && ctx.projectHierarchy) {
      const allowedIds = new Set([matchedProjId, ...(ctx.projectHierarchy[matchedProjId] || [])]);
      return allowedIds.has(task.projectId);
    }
    return (task.projectName || '').toLowerCase() === projName;
  }
  if (atom.startsWith('#')) {
    const projName = stripQuotes(atom.slice(1)).toLowerCase();
    if (ctx.projectsByName?.[projName]) {
      return task.projectId === ctx.projectsByName[projName];
    }
    return (task.projectName || '').toLowerCase() === projName;
  }

  // Sections: /Section
  if (atom.startsWith('/')) {
    const secName = stripQuotes(atom.slice(1)).toLowerCase();
    return (task.sectionName || '').toLowerCase() === secName;
  }

  // Assignees: "assigned to: me", "assigned to: others", "assigned to: Maya", "assigned", "unassigned"
  if (lower === 'assigned') {
    return Boolean(task.assigneeId);
  }
  if (lower === 'unassigned' || lower === 'no assignee') {
    return !task.assigneeId;
  }
  const assignedMatch = atom.match(/^assigned\s+to:\s*(.+)$/i);
  if (assignedMatch) {
    const target = stripQuotes(assignedMatch[1]).toLowerCase();
    if (target === 'me') {
      return task.assigneeId === ctx.currentUserId;
    }
    if (target === 'others') {
      return Boolean(task.assigneeId && task.assigneeId !== ctx.currentUserId);
    }
    return (
      (task.assigneeName || '').toLowerCase().includes(target) ||
      (task.assigneeEmail || '').toLowerCase() === target
    );
  }

  // Explicit search: keyword
  const searchMatch = atom.match(/^search:\s*(.+)$/i);
  if (searchMatch) {
    const kw = stripQuotes(searchMatch[1]).toLowerCase();
    return (
      task.title.toLowerCase().includes(kw) ||
      (task.description || '').toLowerCase().includes(kw)
    );
  }

  // Date expression fallback (e.g. "nov 30", "2026-12-01", "mon")
  const parsedDate = parseSimpleDateExpression(atom, now);
  if (parsedDate) {
    return Boolean(due && isSameDay(due, parsedDate.date));
  }

  // Bare keyword search fallback
  const cleanKw = stripQuotes(lower);
  return (
    task.title.toLowerCase().includes(cleanKw) ||
    (task.description || '').toLowerCase().includes(cleanKw)
  );
}

function evalAST(node: ASTNode, task: FilterableTask, ctx: FilterEvalContext): boolean {
  switch (node.kind) {
    case 'OR':
      return evalAST(node.left, task, ctx) || evalAST(node.right, task, ctx);
    case 'AND':
      return evalAST(node.left, task, ctx) && evalAST(node.right, task, ctx);
    case 'NOT':
      return !evalAST(node.operand, task, ctx);
    case 'ATOM':
      return evaluateAtom(node.raw, task, ctx);
  }
}

export function validateFilterQuery(query: string): { valid: boolean; error?: string } {
  try {
    const tokens = tokenizeFilterQuery(query);
    if (tokens.length === 0) {
      return { valid: false, error: 'Filter query cannot be empty.' };
    }
    new FilterParser(tokens).parse();
    return { valid: true };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : 'Invalid filter query' };
  }
}

export function evaluateFilterQuery<T extends FilterableTask>(
  query: string,
  tasks: T[],
  ctx: FilterEvalContext
): T[] {
  const trimmed = query.trim();
  if (!trimmed) return tasks;

  const tokens = tokenizeFilterQuery(trimmed);
  const ast = new FilterParser(tokens).parse();

  return tasks.filter((t) => !t.isCompleted && evalAST(ast, t, ctx));
}
