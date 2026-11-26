import {
  addDays,
  addHours,
  addMinutes,
  addMonths,
  addWeeks,
  setHours,
  setMinutes,
  setSeconds,
  setMilliseconds,
  startOfDay,
  isValid,
} from 'date-fns';

export type NLPTokenType =
  | 'date'
  | 'recurrence'
  | 'priority'
  | 'project'
  | 'section'
  | 'label'
  | 'assignee'
  | 'duration'
  | 'deadline';

export interface NLPToken {
  type: NLPTokenType;
  text: string;
  start: number;
  end: number;
}

export interface NLPContext {
  now?: Date;
  projects?: Array<{ id: string; name: string }>;
  sections?: Array<{ id: string; name: string; projectId?: string }>;
  labels?: Array<{ id: string; name: string }>;
  users?: Array<{ id: string; name: string; email?: string }>;
}

export interface ParsedTaskInput {
  raw: string;
  cleanTitle: string;
  tokens: NLPToken[];
  dueDate: Date | null;
  hasTime: boolean;
  explicitNoDate: boolean;
  recurrenceRule: string | null;
  isStrictRecurrence: boolean;
  priority: 1 | 2 | 3 | 4 | null;
  projectName: string | null;
  projectId: string | null;
  sectionName: string | null;
  sectionId: string | null;
  labels: string[];
  assigneeName: string | null;
  assigneeId: string | null;
  durationMinutes: number | null;
  deadline: Date | null;
}

export interface AutocompleteTrigger {
  trigger: '#' | '/' | '@' | '+';
  query: string;
  replaceStart: number;
  replaceEnd: number;
}

const WEEKDAY_MAP: Record<string, number> = {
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

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function normalizeTime(base: Date, hour: number, minute: number): Date {
  return setMilliseconds(setSeconds(setMinutes(setHours(base, hour), minute), 0), 0);
}

function parseTimeString(rawTime: string): { hour: number; minute: number } | null {
  const cleaned = rawTime.trim().toLowerCase();
  if (cleaned === 'noon') return { hour: 12, minute: 0 };
  if (cleaned === 'midnight') return { hour: 0, minute: 0 };

  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;

  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3]?.toLowerCase();

  if (minute < 0 || minute > 59) return null;

  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === 'pm' && hour !== 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
  } else {
    if (hour < 0 || hour > 23) return null;
    // Require colon if no am/pm so bare integers aren't treated as times
    if (!match[2]) return null;
  }

  return { hour, minute };
}

function nextWeekdayDate(from: Date, targetDow: number, forceFuture: boolean): Date {
  const base = startOfDay(from);
  const currentDow = base.getDay();
  let diff = (targetDow - currentDow + 7) % 7;
  if (diff === 0 && forceFuture) {
    diff = 7;
  }
  return addDays(base, diff);
}

export function parseSimpleDateExpression(expr: string, now: Date): { date: Date; hasTime: boolean } | null {
  const trimmed = expr.trim().toLowerCase();
  const today = startOfDay(now);

  // Extract trailing time if present: e.g. "tomorrow at 2pm" or "next mon 14:30"
  let datePart = trimmed;
  let parsedTime: { hour: number; minute: number } | null = null;

  const timeSuffixMatch = trimmed.match(
    /^(.*?)(?:\s+at\s+|\s+)(noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2})$/i
  );
  if (timeSuffixMatch && timeSuffixMatch[1].trim().length > 0) {
    const candidateTime = parseTimeString(timeSuffixMatch[2]);
    if (candidateTime) {
      datePart = timeSuffixMatch[1].trim();
      parsedTime = candidateTime;
    }
  } else if (trimmed.startsWith('at ')) {
    const candidateTime = parseTimeString(trimmed.slice(3));
    if (candidateTime) {
      return { date: normalizeTime(today, candidateTime.hour, candidateTime.minute), hasTime: true };
    }
  }

  let resolvedDate: Date | null = null;

  if (datePart === 'today' || datePart === 'tod') {
    resolvedDate = today;
  } else if (datePart === 'tomorrow' || datePart === 'tmr' || datePart === 'tom') {
    resolvedDate = addDays(today, 1);
  } else if (datePart === 'yesterday') {
    resolvedDate = addDays(today, -1);
  } else if (datePart === 'weekend' || datePart === 'this weekend') {
    resolvedDate = nextWeekdayDate(today, 6, false);
  } else if (datePart === 'next week') {
    resolvedDate = nextWeekdayDate(today, 1, true);
  } else if (datePart === 'next month') {
    resolvedDate = startOfDay(addMonths(today, 1));
  } else {
    // Relative "in X days/weeks/months/hours/mins"
    const relMatch = datePart.match(/^in\s+(\d+)\s*(d|day|days|w|week|weeks|mo|month|months|h|hr|hrs|hour|hours|m|min|mins|minute|minutes)$/i);
    if (relMatch) {
      const amount = parseInt(relMatch[1], 10);
      const unit = relMatch[2].toLowerCase();
      if (unit.startsWith('h')) {
        return { date: addHours(now, amount), hasTime: true };
      }
      if (unit.startsWith('min') || unit === 'm') {
        return { date: addMinutes(now, amount), hasTime: true };
      }
      if (unit.startsWith('d')) resolvedDate = addDays(today, amount);
      else if (unit.startsWith('w')) resolvedDate = addWeeks(today, amount);
      else if (unit.startsWith('mo')) resolvedDate = addMonths(today, amount);
    }

    // Weekday: "mon", "friday", "next mon", "this fri"
    if (!resolvedDate) {
      const wdMatch = datePart.match(/^(?:(next|this)\s+)?(sun|sunday|mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)$/i);
      if (wdMatch) {
        const modifier = wdMatch[1]?.toLowerCase();
        const dow = WEEKDAY_MAP[wdMatch[2].toLowerCase()];
        resolvedDate = nextWeekdayDate(today, dow, modifier === 'next' || today.getDay() === dow);
      }
    }

    // ISO date: YYYY-MM-DD
    if (!resolvedDate) {
      const isoMatch = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (isoMatch) {
        const d = new Date(
          parseInt(isoMatch[1], 10),
          parseInt(isoMatch[2], 10) - 1,
          parseInt(isoMatch[3], 10)
        );
        if (isValid(d)) resolvedDate = startOfDay(d);
      }
    }

    // Month + Day (+ optional Year): "nov 30", "dec 15 2027", "15 dec"
    if (!resolvedDate) {
      const mdMatch = datePart.match(
        /^(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+(\d{1,2})(?:,?\s+(\d{4}))?$/i
      );
      const dmMatch = !mdMatch
        ? datePart.match(
            /^(\d{1,2})\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:,?\s+(\d{4}))?$/i
          )
        : null;

      if (mdMatch || dmMatch) {
        const monthIdx = mdMatch
          ? MONTH_MAP[mdMatch[1].toLowerCase()]
          : MONTH_MAP[dmMatch![2].toLowerCase()];
        const dayNum = parseInt(mdMatch ? mdMatch[2] : dmMatch![1], 10);
        const explicitYear = (mdMatch ? mdMatch[3] : dmMatch![3])
          ? parseInt((mdMatch ? mdMatch[3] : dmMatch![3])!, 10)
          : null;

        let year = explicitYear ?? today.getFullYear();
        let candidate = new Date(year, monthIdx, dayNum);
        if (!explicitYear && candidate < today) {
          candidate = new Date(year + 1, monthIdx, dayNum);
        }
        if (isValid(candidate) && candidate.getDate() === dayNum) {
          resolvedDate = startOfDay(candidate);
        }
      }
    }
  }

  if (!resolvedDate) return null;

  if (parsedTime) {
    return {
      date: normalizeTime(resolvedDate, parsedTime.hour, parsedTime.minute),
      hasTime: true,
    };
  }

  return { date: resolvedDate, hasTime: false };
}

function overlaps(tokens: NLPToken[], start: number, end: number): boolean {
  return tokens.some((t) => start < t.end && end > t.start);
}

function addToken(tokens: NLPToken[], token: NLPToken): boolean {
  if (overlaps(tokens, token.start, token.end)) return false;
  tokens.push(token);
  return true;
}

function matchPrefixedEntity(
  input: string,
  prefix: '#' | '/' | '@' | '+',
  entities: Array<{ id: string; name: string }> | undefined,
  tokens: NLPToken[],
  type: NLPTokenType,
  allowMultiple: boolean
): Array<{ name: string; id: string | null }> {
  const results: Array<{ name: string; id: string | null }> = [];
  const sortedEntities = entities
    ? [...entities].sort((a, b) => b.name.length - a.name.length)
    : [];

  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    const prev = i === 0 ? ' ' : input[i - 1];
    if (ch === prefix && /\s/.test(prev) && !overlaps(tokens, i, i + 1)) {
      // Quoted form: #"My Project"
      if (input[i + 1] === '"') {
        const closeQuote = input.indexOf('"', i + 2);
        if (closeQuote > i + 2) {
          const name = input.slice(i + 2, closeQuote).trim();
          const matched = sortedEntities.find((e) => e.name.toLowerCase() === name.toLowerCase());
          if (addToken(tokens, { type, text: input.slice(i, closeQuote + 1), start: i, end: closeQuote + 1 })) {
            results.push({ name: matched?.name ?? name, id: matched?.id ?? null });
            if (!allowMultiple) return results;
            i = closeQuote + 1;
            continue;
          }
        }
      }

      // Context-aware multi-word entity match
      let matchedKnown: { id: string; name: string; end: number } | null = null;
      for (const ent of sortedEntities) {
        const candidateSlice = input.slice(i + 1, i + 1 + ent.name.length);
        const afterChar = input[i + 1 + ent.name.length];
        if (
          candidateSlice.toLowerCase() === ent.name.toLowerCase() &&
          (!afterChar || /[\s,.;!?)]/.test(afterChar))
        ) {
          matchedKnown = { id: ent.id, name: ent.name, end: i + 1 + ent.name.length };
          break;
        }
      }

      if (matchedKnown) {
        if (addToken(tokens, { type, text: input.slice(i, matchedKnown.end), start: i, end: matchedKnown.end })) {
          results.push({ name: matchedKnown.name, id: matchedKnown.id });
          if (!allowMultiple) return results;
          i = matchedKnown.end;
          continue;
        }
      }

      // Single-token fallback: #Project, /Section, @label, +User
      const rest = input.slice(i + 1);
      const tokenMatch = rest.match(/^([A-Za-z0-9][\w-]*)/);
      if (tokenMatch) {
        const rawName = tokenMatch[1];
        const end = i + 1 + rawName.length;
        const fuzzy = sortedEntities.find((e) => e.name.toLowerCase() === rawName.toLowerCase());
        if (addToken(tokens, { type, text: input.slice(i, end), start: i, end })) {
          results.push({ name: fuzzy?.name ?? rawName, id: fuzzy?.id ?? null });
          if (!allowMultiple) return results;
          i = end;
          continue;
        }
      }
    }
    i++;
  }

  return results;
}

export function parseTaskInput(input: string, context: NLPContext = {}): ParsedTaskInput {
  const now = context.now ?? new Date();
  const today = startOfDay(now);
  const tokens: NLPToken[] = [];

  let dueDate: Date | null = null;
  let hasTime = false;
  let explicitNoDate = false;
  let recurrenceRule: string | null = null;
  let isStrictRecurrence = false;
  let priority: 1 | 2 | 3 | 4 | null = null;
  let durationMinutes: number | null = null;
  let deadline: Date | null = null;

  // 1. Deadlines in curly braces: {dec 15}, {tomorrow}, {2026-12-01}
  const deadlineRegex = /\{([^{}]+)\}/g;
  let dlMatch: RegExpExecArray | null;
  while ((dlMatch = deadlineRegex.exec(input)) !== null) {
    const parsed = parseSimpleDateExpression(dlMatch[1], now);
    if (parsed) {
      const start = dlMatch.index;
      const end = start + dlMatch[0].length;
      if (addToken(tokens, { type: 'deadline', text: dlMatch[0], start, end })) {
        deadline = parsed.date;
        break;
      }
    }
  }

  // 2. Prefixed entities: #Project, /Section, @label, +Assignee
  const projects = matchPrefixedEntity(input, '#', context.projects, tokens, 'project', false);
  const sections = matchPrefixedEntity(input, '/', context.sections, tokens, 'section', false);
  const labelMatches = matchPrefixedEntity(input, '@', context.labels, tokens, 'label', true);
  const assignees = matchPrefixedEntity(input, '+', context.users, tokens, 'assignee', false);

  // 3. Priority: p1, p2, p3, p4
  const prioRegex = /(?:^|\s)(p[1-4])(?=\s|$)/gi;
  let prioMatch: RegExpExecArray | null;
  while ((prioMatch = prioRegex.exec(input)) !== null) {
    const pText = prioMatch[1];
    const start = prioMatch.index + (prioMatch[0].length - pText.length);
    const end = start + pText.length;
    if (addToken(tokens, { type: 'priority', text: pText, start, end })) {
      priority = parseInt(pText[1], 10) as 1 | 2 | 3 | 4;
      break;
    }
  }

  // 4. Recurrence rules:
  // Supports "every! 3 days", "every 2 weeks", "every day at 9am", "every mon, wed, fri", "every weekday", "daily", "weekly", "monthly", "yearly"
  const recPatterns = [
    /(?:^|\s)(every!?\s+(?:\d+\s+)?(?:day|days|weekday|weekdays|workday|workdays|weekend|weekends|week|weeks|month|months|year|years)(?:\s+at\s+(?:noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2}))?)(?=\s|$)/i,
    /(?:^|\s)(every!?\s+(?:(?:sun|sunday|mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)(?:\s*,\s*|\s+and\s+)?)+(?:\s+at\s+(?:noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2}))?)(?=\s|$)/i,
    /(?:^|\s)(daily|weekly|monthly|yearly|annually)(?=\s|$)/i,
  ];

  for (const regex of recPatterns) {
    const m = regex.exec(input);
    if (m) {
      const rawRule = m[1].trim();
      const start = m.index + (m[0].length - m[1].length);
      const end = start + m[1].length;
      if (!overlaps(tokens, start, end)) {
        addToken(tokens, { type: 'recurrence', text: rawRule, start, end });
        isStrictRecurrence = /^every!/i.test(rawRule);

        // Check if recurrence has an embedded "at <time>"
        const recTimeMatch = rawRule.match(/^(.*?)\s+at\s+(noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2})$/i);
        if (recTimeMatch) {
          recurrenceRule = recTimeMatch[1].trim().toLowerCase();
          const t = parseTimeString(recTimeMatch[2]);
          if (t) {
            dueDate = normalizeTime(today, t.hour, t.minute);
            hasTime = true;
          }
        } else {
          const lower = rawRule.toLowerCase();
          if (lower === 'daily') recurrenceRule = 'every day';
          else if (lower === 'weekly') recurrenceRule = 'every week';
          else if (lower === 'monthly') recurrenceRule = 'every month';
          else if (lower === 'yearly' || lower === 'annually') recurrenceRule = 'every year';
          else recurrenceRule = lower;
        }
        break;
      }
    }
  }

  // 5. Duration: "for 1h 30m", "for 45m", "1h30m", "30m", "2h"
  const durPatterns = [
    /(?:^|\s)((?:for\s+)?(\d+)\s*h(?:ours?|rs?)?\s*(\d+)\s*m(?:inutes?|ins?)?)(?=\s|$)/i,
    /(?:^|\s)((?:for\s+)?(\d+)\s*h(?:ours?|rs?)?)(?=\s|$)/i,
    /(?:^|\s)((?:for\s+)?(\d+)\s*m(?:inutes?|ins?)?)(?=\s|$)/i,
  ];

  for (let pIdx = 0; pIdx < durPatterns.length; pIdx++) {
    const m = durPatterns[pIdx].exec(input);
    if (m) {
      const fullDur = m[1];
      const start = m.index + (m[0].length - fullDur.length);
      const end = start + fullDur.length;
      if (!overlaps(tokens, start, end)) {
        addToken(tokens, { type: 'duration', text: fullDur, start, end });
        if (pIdx === 0) {
          durationMinutes = parseInt(m[2], 10) * 60 + parseInt(m[3], 10);
        } else if (pIdx === 1) {
          durationMinutes = parseInt(m[2], 10) * 60;
        } else {
          durationMinutes = parseInt(m[2], 10);
        }
        break;
      }
    }
  }

  // 6. Explicit "no date" / "no due date"
  const noDateMatch = /(?:^|\s)(no\s+(?:due\s+)?date)(?=\s|$)/i.exec(input);
  if (noDateMatch) {
    const txt = noDateMatch[1];
    const start = noDateMatch.index + (noDateMatch[0].length - txt.length);
    const end = start + txt.length;
    if (addToken(tokens, { type: 'date', text: txt, start, end })) {
      explicitNoDate = true;
      dueDate = null;
    }
  }

  // 7. Natural Date & Time Phrases
  if (!explicitNoDate) {
    const timeTail = `(?:\\s+at\\s+(?:noon|midnight|\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)|\\d{1,2}:\\d{2})|\\s+(?:\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)|\\d{1,2}:\\d{2}))?`;
    const dateRegexes = [
      new RegExp(`(?:^|\\s)((?:today|tod|tomorrow|tmr|tom|yesterday|this\\s+weekend|weekend|next\\s+week|next\\s+month)${timeTail})(?=\\s|$)`, 'i'),
      new RegExp(`(?:^|\\s)(in\\s+\\d+\\s*(?:days?|weeks?|months?|hours?|hrs?|minutes?|mins?))(?=\\s|$)`, 'i'),
      new RegExp(`(?:^|\\s)((?:(?:next|this)\\s+)?(?:sun|sunday|mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)${timeTail})(?=\\s|$)`, 'i'),
      new RegExp(`(?:^|\\s)((?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\\s+\\d{1,2}(?:,?\\s+\\d{4})?${timeTail})(?=\\s|$)`, 'i'),
      new RegExp(`(?:^|\\s)(\\d{1,2}\\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:,?\\s+\\d{4})?${timeTail})(?=\\s|$)`, 'i'),
      new RegExp(`(?:^|\\s)(\\d{4}-\\d{2}-\\d{2}${timeTail})(?=\\s|$)`, 'i'),
      new RegExp(`(?:^|\\s)(at\\s+(?:noon|midnight|\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)|\\d{1,2}:\\d{2}))(?=\\s|$)`, 'i'),
    ];

    for (const dRegex of dateRegexes) {
      const m = dRegex.exec(input);
      if (m) {
        const rawDate = m[1];
        const start = m.index + (m[0].length - rawDate.length);
        const end = start + rawDate.length;
        if (!overlaps(tokens, start, end)) {
          const parsed = parseSimpleDateExpression(rawDate, now);
          if (parsed) {
            addToken(tokens, { type: 'date', text: rawDate, start, end });
            dueDate = parsed.date;
            hasTime = parsed.hasTime;
            break;
          }
        }
      }
    }
  }

  // If recurring rule was provided without an explicit due date, initialize dueDate sensibly
  if (recurrenceRule && !dueDate && !explicitNoDate) {
    const recWeekdayMatch = recurrenceRule.match(
      /every!?\s+(sun|sunday|mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)/i
    );
    if (recWeekdayMatch) {
      const dow = WEEKDAY_MAP[recWeekdayMatch[1].toLowerCase()];
      dueDate = nextWeekdayDate(today, dow, false);
    } else {
      dueDate = today;
    }
  }

  // Sort tokens by start index
  tokens.sort((a, b) => a.start - b.start);

  // Build cleanTitle by removing token spans
  let clean = '';
  let cursor = 0;
  for (const tok of tokens) {
    clean += input.slice(cursor, tok.start);
    cursor = tok.end;
  }
  clean += input.slice(cursor);
  const cleanTitle = clean.replace(/\s+/g, ' ').trim() || input.trim();

  return {
    raw: input,
    cleanTitle,
    tokens,
    dueDate,
    hasTime,
    explicitNoDate,
    recurrenceRule,
    isStrictRecurrence,
    priority,
    projectName: projects[0]?.name ?? null,
    projectId: projects[0]?.id ?? null,
    sectionName: sections[0]?.name ?? null,
    sectionId: sections[0]?.id ?? null,
    labels: Array.from(new Set(labelMatches.map((l) => l.name))),
    assigneeName: assignees[0]?.name ?? null,
    assigneeId: assignees[0]?.id ?? null,
    durationMinutes,
    deadline,
  };
}

export function detectAutocompleteTrigger(
  input: string,
  cursorIndex: number
): AutocompleteTrigger | null {
  if (cursorIndex <= 0 || cursorIndex > input.length) return null;
  const beforeCursor = input.slice(0, cursorIndex);
  const match = beforeCursor.match(/(?:^|\s)([#/@+])([^\s#/@+]*)$/);
  if (!match) return null;

  const trigger = match[1] as '#' | '/' | '@' | '+';
  const query = match[2];
  const replaceStart = cursorIndex - query.length - 1;
  return {
    trigger,
    query,
    replaceStart,
    replaceEnd: cursorIndex,
  };
}
