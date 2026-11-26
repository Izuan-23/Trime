import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { serializeTasksToCSV, parseCSVRows } from '@/lib/csv-json';

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const fmt = searchParams.get('format') === 'csv' ? 'csv' : 'json';

  const projects = await prisma.project.findMany({
    where: { ownerId: user.id },
    include: { sections: true },
  });
  const projectIds = projects.map((p) => p.id);
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const sectionMap = new Map(
    projects.flatMap((p) => p.sections.map((s) => [s.id, s.name] as const))
  );

  const tasks = await prisma.task.findMany({
    where: { projectId: { in: projectIds } },
    include: { labels: { include: { label: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const labels = await prisma.label.findMany({ where: { userId: user.id } });
  const filters = await prisma.filter.findMany({ where: { userId: user.id } });

  if (fmt === 'csv') {
    const csv = serializeTasksToCSV(
      tasks.map((t) => ({
        title: t.title,
        description: t.description,
        priority: t.priority,
        dueDate: t.dueDate ? t.dueDate.toISOString() : '',
        deadline: t.deadline ? t.deadline.toISOString() : '',
        recurrenceRule: t.recurrenceRule || '',
        durationMinutes: t.durationMinutes ? String(t.durationMinutes) : '',
        project: projectMap.get(t.projectId)?.name || 'Inbox',
        section: t.sectionId ? sectionMap.get(t.sectionId) || '' : '',
        labels: t.labels.map((tl) => tl.label.name).join(';'),
        isCompleted: t.isCompleted ? 'true' : 'false',
      }))
    );

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="trime-tasks-export.csv"',
      },
    });
  }

  const backup = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    projects: projects.map((p) => ({
      name: p.name,
      color: p.color,
      icon: p.icon,
      isInbox: p.isInbox,
      isFavorite: p.isFavorite,
      sections: p.sections.map((s) => s.name),
    })),
    labels: labels.map((l) => ({ name: l.name, color: l.color, isFavorite: l.isFavorite })),
    filters: filters.map((f) => ({ name: f.name, query: f.query, color: f.color })),
    tasks: tasks.map((t) => ({
      title: t.title,
      description: t.description,
      priority: t.priority,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      hasTime: t.hasTime,
      durationMinutes: t.durationMinutes,
      deadline: t.deadline ? t.deadline.toISOString() : null,
      recurrenceRule: t.recurrenceRule,
      isStrictRecurrence: t.isStrictRecurrence,
      isCompleted: t.isCompleted,
      projectName: projectMap.get(t.projectId)?.name || 'Inbox',
      sectionName: t.sectionId ? sectionMap.get(t.sectionId) || null : null,
      labels: t.labels.map((tl) => tl.label.name),
    })),
  };

  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="trime-workspace-backup.json"',
    },
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const format = body.format === 'csv' ? 'csv' : 'json';
  const content = String(body.content || '');
  if (!content.trim()) {
    return NextResponse.json({ error: 'Import file content is empty.' }, { status: 400 });
  }

  let importedTasksCount = 0;

  const ensureProjectAndSection = async (projName: string, secName?: string | null) => {
    const cleanProj = (projName || 'Inbox').trim();
    let proj = await prisma.project.findFirst({
      where: {
        ownerId: user.id,
        ...(cleanProj.toLowerCase() === 'inbox' ? { isInbox: true } : { name: cleanProj }),
      },
    });
    if (!proj) {
      proj = await prisma.project.create({
        data: {
          name: cleanProj,
          color: '#246fe0',
          ownerId: user.id,
          members: { create: { userId: user.id, role: 'owner' } },
        },
      });
    }

    let secId: string | null = null;
    if (secName && secName.trim()) {
      let sec = await prisma.section.findFirst({
        where: { projectId: proj.id, name: secName.trim() },
      });
      if (!sec) {
        sec = await prisma.section.create({
          data: { name: secName.trim(), projectId: proj.id },
        });
      }
      secId = sec.id;
    }

    return { projectId: proj.id, sectionId: secId };
  };

  const ensureLabels = async (names: string[]) => {
    const ids: string[] = [];
    for (const raw of names) {
      const clean = raw.trim().replace(/^@/, '');
      if (!clean) continue;
      let lbl = await prisma.label.findUnique({
        where: { userId_name: { userId: user.id, name: clean } },
      });
      if (!lbl) {
        lbl = await prisma.label.create({
          data: { name: clean, color: '#808080', userId: user.id },
        });
      }
      ids.push(lbl.id);
    }
    return ids;
  };

  if (format === 'csv') {
    const rows = parseCSVRows(content);
    for (const r of rows) {
      const title = r.title || r.content || r.task || '';
      if (!title.trim()) continue;
      const { projectId, sectionId } = await ensureProjectAndSection(
        r.project || 'Inbox',
        r.section || null
      );
      const labelNames = (r.labels || '')
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const labelIds = await ensureLabels(labelNames);
      const prio = [1, 2, 3, 4].includes(Number(r.priority)) ? Number(r.priority) : 4;

      await prisma.task.create({
        data: {
          title: title.trim(),
          description: r.description || '',
          priority: prio,
          dueDate: r.duedate ? new Date(r.duedate) : null,
          deadline: r.deadline ? new Date(r.deadline) : null,
          recurrenceRule: r.recurrence || null,
          durationMinutes: r.durationminutes ? Number(r.durationminutes) : null,
          isCompleted: r.completed === 'true',
          projectId,
          sectionId,
          creatorId: user.id,
          labels: { create: labelIds.map((labelId) => ({ labelId })) },
        },
      });
      importedTasksCount++;
    }
  } else {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed.filters)) {
      for (const f of parsed.filters) {
        if (f.name && f.query) {
          await prisma.filter.create({
            data: { name: f.name, query: f.query, color: f.color || '#dc4c3e', userId: user.id },
          });
        }
      }
    }
    if (Array.isArray(parsed.tasks)) {
      for (const t of parsed.tasks) {
        if (!t.title) continue;
        const { projectId, sectionId } = await ensureProjectAndSection(
          t.projectName || 'Inbox',
          t.sectionName || null
        );
        const labelIds = await ensureLabels(Array.isArray(t.labels) ? t.labels : []);
        await prisma.task.create({
          data: {
            title: String(t.title),
            description: String(t.description || ''),
            priority: [1, 2, 3, 4].includes(Number(t.priority)) ? Number(t.priority) : 4,
            dueDate: t.dueDate ? new Date(t.dueDate) : null,
            hasTime: Boolean(t.hasTime),
            durationMinutes: t.durationMinutes ? Number(t.durationMinutes) : null,
            deadline: t.deadline ? new Date(t.deadline) : null,
            recurrenceRule: t.recurrenceRule || null,
            isStrictRecurrence: Boolean(t.isStrictRecurrence),
            isCompleted: Boolean(t.isCompleted),
            projectId,
            sectionId,
            creatorId: user.id,
            labels: { create: labelIds.map((labelId) => ({ labelId })) },
          },
        });
        importedTasksCount++;
      }
    }
  }

  return NextResponse.json({ ok: true, importedTasksCount });
}
