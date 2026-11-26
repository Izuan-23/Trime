export interface ExportedTaskRow {
  title: string;
  description: string;
  priority: number;
  dueDate: string;
  deadline: string;
  recurrenceRule: string;
  durationMinutes: string;
  project: string;
  section: string;
  labels: string;
  isCompleted: string;
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function serializeTasksToCSV(rows: ExportedTaskRow[]): string {
  const headers = [
    'Title',
    'Description',
    'Priority',
    'DueDate',
    'Deadline',
    'Recurrence',
    'DurationMinutes',
    'Project',
    'Section',
    'Labels',
    'Completed',
  ];

  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
      [
        escapeCsvCell(r.title),
        escapeCsvCell(r.description),
        escapeCsvCell(r.priority),
        escapeCsvCell(r.dueDate),
        escapeCsvCell(r.deadline),
        escapeCsvCell(r.recurrenceRule),
        escapeCsvCell(r.durationMinutes),
        escapeCsvCell(r.project),
        escapeCsvCell(r.section),
        escapeCsvCell(r.labels),
        escapeCsvCell(r.isCompleted),
      ].join(',')
    );
  }
  return lines.join('\n');
}

export function parseCSVRows(csvText: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
        if (ch === '\r') i++;
        currentRow.push(currentField);
        if (currentRow.some((c) => c.trim().length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((c) => c.trim().length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());

  return rows.slice(1).map((cols) => {
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = (cols[idx] ?? '').trim();
    });
    return record;
  });
}
