import { NextResponse } from 'next/server';
import { addDays, startOfDay } from 'date-fns';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

interface TemplatePayload {
  color?: string;
  icon?: string;
  layout?: 'list' | 'board' | 'calendar';
  sections: Array<{
    name: string;
    tasks: Array<{
      title: string;
      description?: string;
      priority?: number;
      dueOffsetDays?: number;
      recurrenceRule?: string;
    }>;
  }>;
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const action = String(body.action || '');

  if (action === 'save_from_project') {
    const projectId = String(body.projectId || '');
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        sections: { orderBy: { sortOrder: 'asc' } },
        tasks: {
          where: { parentId: null, isCompleted: false },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });

    const unsectioned = project.tasks.filter((t) => !t.sectionId);
    const sectionsPayload = [
      ...(unsectioned.length > 0
        ? [
            {
              name: 'General',
              tasks: unsectioned.map((t) => ({
                title: t.title,
                description: t.description,
                priority: t.priority,
                recurrenceRule: t.recurrenceRule || undefined,
              })),
            },
          ]
        : []),
      ...project.sections.map((sec) => ({
        name: sec.name,
        tasks: project.tasks
          .filter((t) => t.sectionId === sec.id)
          .map((t) => ({
            title: t.title,
            description: t.description,
            priority: t.priority,
            recurrenceRule: t.recurrenceRule || undefined,
          })),
      })),
    ];

    const tpl = await prisma.projectTemplate.create({
      data: {
        name: String(body.name || `${project.name} Template`).trim(),
        description: String(body.description || `Saved from #${project.name}`),
        category: String(body.category || 'Custom'),
        icon: project.icon || '📋',
        userId: user.id,
        payloadJson: JSON.stringify({
          color: project.color,
          icon: project.icon || '📋',
          sections: sectionsPayload,
        }),
      },
    });

    return NextResponse.json(tpl);
  }

  if (action === 'apply_template') {
    const templateId = String(body.templateId || '');
    const tpl = await prisma.projectTemplate.findUnique({ where: { id: templateId } });
    if (!tpl) return NextResponse.json({ error: 'Template not found' }, { status: 404 });

    const payload = JSON.parse(tpl.payloadJson) as TemplatePayload;
    const today = startOfDay(new Date());

    const createdProject = await prisma.$transaction(async (tx) => {
      const proj = await tx.project.create({
        data: {
          name: String(body.projectName || tpl.name).trim(),
          color: payload.color || '#dc4c3e',
          icon: payload.icon || tpl.icon,
          ownerId: user.id,
          members: { create: { userId: user.id, role: 'owner' } },
        },
      });

      if (payload.layout) {
        await tx.viewPreference.create({
          data: {
            userId: user.id,
            viewKey: `project:${proj.id}`,
            layout: payload.layout,
            groupBy: 'section',
          },
        });
      }

      for (let sIdx = 0; sIdx < (payload.sections || []).length; sIdx++) {
        const secDef = payload.sections[sIdx];
        const sec = await tx.section.create({
          data: {
            name: secDef.name,
            sortOrder: sIdx,
            projectId: proj.id,
          },
        });

        for (let tIdx = 0; tIdx < (secDef.tasks || []).length; tIdx++) {
          const taskDef = secDef.tasks[tIdx];
          await tx.task.create({
            data: {
              title: taskDef.title,
              description: taskDef.description || '',
              priority: taskDef.priority || 4,
              dueDate:
                typeof taskDef.dueOffsetDays === 'number'
                  ? addDays(today, taskDef.dueOffsetDays)
                  : null,
              recurrenceRule: taskDef.recurrenceRule || null,
              sortOrder: tIdx,
              projectId: proj.id,
              sectionId: sec.id,
              creatorId: user.id,
            },
          });
        }
      }

      return proj;
    });

    return NextResponse.json(createdProject);
  }

  return NextResponse.json({ error: 'Invalid template action' }, { status: 400 });
}
