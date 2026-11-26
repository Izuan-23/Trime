import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { addDays, subDays, setHours, setMinutes, startOfDay, format } from 'date-fns';

const prisma = new PrismaClient();

async function main() {
  const force = process.argv.includes('--force');
  if (!force) {
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      console.log('✅ Trime database already seeded; skipping to preserve existing data.');
      return;
    }
  }

  console.log('🌱 Seeding Trime database...');

  // Clean existing records cleanly
  await prisma.pushSubscription.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.reminder.deleteMany();
  await prisma.taskLabel.deleteMany();
  await prisma.task.deleteMany();
  await prisma.section.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.karmaLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.viewPreference.deleteMany();
  await prisma.filter.deleteMany();
  await prisma.label.deleteMany();
  await prisma.projectTemplate.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 10);
  const now = new Date();
  const todayStart = startOfDay(now);

  // 1. Create Demo Users
  const alex = await prisma.user.create({
    data: {
      email: 'alex@trime.app',
      name: 'Alex Rivera',
      passwordHash,
      avatarColor: '#dc4c3e',
      theme: 'trime-red',
      karmaPoints: 3420, // Professional level
      dailyGoal: 5,
      weeklyGoal: 25,
      currentDailyStreak: 9,
      bestDailyStreak: 21,
      currentWeeklyStreak: 4,
      bestWeeklyStreak: 8,
      vacationMode: false,
    },
  });

  const maya = await prisma.user.create({
    data: {
      email: 'maya@trime.app',
      name: 'Maya Chen',
      passwordHash,
      avatarColor: '#4073ff',
      theme: 'light',
      karmaPoints: 5210, // Expert level
      dailyGoal: 6,
      weeklyGoal: 30,
      currentDailyStreak: 14,
      bestDailyStreak: 30,
      currentWeeklyStreak: 5,
      bestWeeklyStreak: 10,
      vacationMode: false,
    },
  });

  // 2. Create Projects for Alex & Maya
  const alexInbox = await prisma.project.create({
    data: {
      name: 'Inbox',
      color: '#246fe0',
      isInbox: true,
      sortOrder: 0,
      ownerId: alex.id,
      members: { create: { userId: alex.id, role: 'owner' } },
    },
  });

  await prisma.project.create({
    data: {
      name: 'Inbox',
      color: '#246fe0',
      isInbox: true,
      sortOrder: 0,
      ownerId: maya.id,
      members: { create: { userId: maya.id, role: 'owner' } },
    },
  });

  const personalProj = await prisma.project.create({
    data: {
      name: 'Personal',
      color: '#299438',
      icon: '🏡',
      isFavorite: true,
      sortOrder: 1,
      ownerId: alex.id,
      members: { create: { userId: alex.id, role: 'owner' } },
    },
  });

  const workProj = await prisma.project.create({
    data: {
      name: 'Product & Engineering',
      color: '#eb8909',
      icon: '⚡',
      isFavorite: true,
      sortOrder: 2,
      ownerId: alex.id,
      members: { create: { userId: alex.id, role: 'owner' } },
    },
  });

  // Nested Sub-project under Product & Engineering
  const launchSubProj = await prisma.project.create({
    data: {
      name: 'Q4 Launch',
      color: '#dc4c3e',
      icon: '🚀',
      sortOrder: 3,
      ownerId: alex.id,
      parentId: workProj.id,
      members: { create: { userId: alex.id, role: 'owner' } },
    },
  });

  // Shared Project between Alex and Maya
  const sharedSprint = await prisma.project.create({
    data: {
      name: 'Design Sprint',
      color: '#884dff',
      icon: '🎨',
      isFavorite: true,
      isShared: true,
      sortOrder: 4,
      ownerId: alex.id,
      members: {
        create: [
          { userId: alex.id, role: 'owner' },
          { userId: maya.id, role: 'editor' },
        ],
      },
    },
  });

  // Archived Project for testing Archive tab
  await prisma.project.create({
    data: {
      name: '2025 Annual Review',
      color: '#808080',
      icon: '🗄️',
      isArchived: true,
      sortOrder: 5,
      ownerId: alex.id,
      members: { create: { userId: alex.id, role: 'owner' } },
    },
  });

  // 3. Create Sections
  const secBacklog = await prisma.section.create({
    data: { name: 'Backlog', sortOrder: 0, projectId: sharedSprint.id },
  });
  const secInProgress = await prisma.section.create({
    data: { name: 'In Progress', sortOrder: 1, projectId: sharedSprint.id },
  });
  const secReview = await prisma.section.create({
    data: { name: 'Ready for Review', sortOrder: 2, projectId: sharedSprint.id },
  });

  const secRoutines = await prisma.section.create({
    data: { name: 'Daily Routines', sortOrder: 0, projectId: personalProj.id },
  });
  const secErrands = await prisma.section.create({
    data: { name: 'Errands & Home', sortOrder: 1, projectId: personalProj.id },
  });

  const secMilestone = await prisma.section.create({
    data: { name: 'Launch Checklist', sortOrder: 0, projectId: launchSubProj.id },
  });

  // 4. Create Labels for Alex
  const lblWork = await prisma.label.create({
    data: { name: 'work', color: '#eb8909', isFavorite: true, sortOrder: 0, userId: alex.id },
  });
  const lblDeepFocus = await prisma.label.create({
    data: { name: 'deep-focus', color: '#dc4c3e', isFavorite: true, sortOrder: 1, userId: alex.id },
  });
  const lblWaiting = await prisma.label.create({
    data: { name: 'waiting', color: '#884dff', sortOrder: 2, userId: alex.id },
  });
  const lblQuick = await prisma.label.create({
    data: { name: 'quick', color: '#299438', sortOrder: 3, userId: alex.id },
  });

  // 5. Create Saved Boolean Filters for Alex
  await prisma.filter.createMany({
    data: [
      {
        name: 'High Priority Today',
        query: '(overdue | today) & (p1 | p2)',
        color: '#dc4c3e',
        isFavorite: true,
        sortOrder: 0,
        userId: alex.id,
      },
      {
        name: 'Deep Focus Queue',
        query: '@deep-focus & !@waiting',
        color: '#eb8909',
        isFavorite: true,
        sortOrder: 1,
        userId: alex.id,
      },
      {
        name: 'Assigned to Me',
        query: 'assigned to: me & !subtask',
        color: '#4073ff',
        isFavorite: false,
        sortOrder: 2,
        userId: alex.id,
      },
      {
        name: 'Unscheduled Inbox & Personal',
        query: '#Personal & no date',
        color: '#299438',
        isFavorite: false,
        sortOrder: 3,
        userId: alex.id,
      },
    ],
  });

  // 6. Create Rich Tasks (Overdue, Today, Recurring, Nested Subtasks, Shared, Upcoming)
  // Overdue tasks
  const overdueTask1 = await prisma.task.create({
    data: {
      title: 'Approve final Q4 cloud infrastructure budget',
      description: 'Verify reserved instance estimates and sign off in finance portal.',
      priority: 1,
      dueDate: subDays(todayStart, 2),
      deadline: addDays(todayStart, 1),
      durationMinutes: 30,
      projectId: workProj.id,
      creatorId: alex.id,
      assigneeId: alex.id,
      sortOrder: 0,
      labels: { create: [{ labelId: lblWork.id }, { labelId: lblDeepFocus.id }] },
    },
  });

  await prisma.task.create({
    data: {
      title: 'Send dentist insurance reimbursement form',
      priority: 2,
      dueDate: subDays(todayStart, 1),
      durationMinutes: 15,
      projectId: personalProj.id,
      sectionId: secErrands.id,
      creatorId: alex.id,
      sortOrder: 1,
      labels: { create: [{ labelId: lblQuick.id }] },
    },
  });

  // Today tasks (including nested subtasks & recurring rules)
  const parentLaunchTask = await prisma.task.create({
    data: {
      title: 'Finalize Trime v1.0 release readiness review',
      description:
        'Complete pre-flight verification across **NLP**, **Kanban**, and **Karma** modules.\n\n- Check keyboard navigation\n- Verify mobile responsive breakpoints',
      priority: 1,
      dueDate: setMinutes(setHours(todayStart, 14), 0),
      hasTime: true,
      durationMinutes: 60,
      deadline: addDays(todayStart, 2),
      projectId: launchSubProj.id,
      sectionId: secMilestone.id,
      creatorId: alex.id,
      assigneeId: alex.id,
      sortOrder: 0,
      labels: { create: [{ labelId: lblWork.id }, { labelId: lblDeepFocus.id }] },
    },
  });

  // Subtasks under parentLaunchTask (2 completed, 2 open -> 2/4 progress, plus a 2nd-level nested subtask!)
  await prisma.task.create({
    data: {
      title: 'Audit SQLite query indexes for fast filter queries',
      priority: 2,
      isCompleted: true,
      completedAt: subDays(now, 1),
      projectId: launchSubProj.id,
      sectionId: secMilestone.id,
      parentId: parentLaunchTask.id,
      creatorId: alex.id,
      sortOrder: 0,
    },
  });

  await prisma.task.create({
    data: {
      title: 'Verify Light, Dark, Trime Red, Tangerine & Graphite contrast',
      priority: 3,
      isCompleted: true,
      completedAt: now,
      projectId: launchSubProj.id,
      sectionId: secMilestone.id,
      parentId: parentLaunchTask.id,
      creatorId: alex.id,
      sortOrder: 1,
    },
  });

  const subTask3 = await prisma.task.create({
    data: {
      title: 'Record 90-second product walkthrough clip',
      priority: 2,
      durationMinutes: 45,
      projectId: launchSubProj.id,
      sectionId: secMilestone.id,
      parentId: parentLaunchTask.id,
      creatorId: alex.id,
      sortOrder: 2,
    },
  });

  // Deeply nested subtask (level 2)
  await prisma.task.create({
    data: {
      title: 'Draft voiceover script bullets',
      priority: 3,
      projectId: launchSubProj.id,
      sectionId: secMilestone.id,
      parentId: subTask3.id,
      creatorId: alex.id,
      sortOrder: 0,
    },
  });

  await prisma.task.create({
    data: {
      title: 'Publish changelog and notify beta waitlist',
      priority: 1,
      projectId: launchSubProj.id,
      sectionId: secMilestone.id,
      parentId: parentLaunchTask.id,
      creatorId: alex.id,
      sortOrder: 3,
    },
  });

  // Recurring tasks
  await prisma.task.create({
    data: {
      title: 'Morning inbox zero & top-3 priorities review',
      description: 'Keep triage under 15 minutes before opening Slack or email.',
      priority: 2,
      dueDate: setMinutes(setHours(todayStart, 9), 0),
      hasTime: true,
      durationMinutes: 15,
      recurrenceRule: 'every day',
      isStrictRecurrence: false,
      projectId: personalProj.id,
      sectionId: secRoutines.id,
      creatorId: alex.id,
      sortOrder: 0,
      labels: { create: [{ labelId: lblQuick.id }] },
    },
  });

  await prisma.task.create({
    data: {
      title: 'Water indoor fiddle-leaf fig & monstera plants',
      priority: 3,
      dueDate: todayStart,
      recurrenceRule: 'every! 4 days',
      isStrictRecurrence: true,
      projectId: personalProj.id,
      sectionId: secRoutines.id,
      creatorId: alex.id,
      sortOrder: 1,
    },
  });

  // Shared Project Tasks (Alex & Maya)
  const sharedTask1 = await prisma.task.create({
    data: {
      title: 'Design interactive Command Palette (`Cmd+K`) empty state',
      description: 'Include keyboard hints for jumping to projects, views, and themes.',
      priority: 1,
      dueDate: setMinutes(setHours(todayStart, 16), 30),
      hasTime: true,
      durationMinutes: 45,
      projectId: sharedSprint.id,
      sectionId: secInProgress.id,
      creatorId: maya.id,
      assigneeId: alex.id,
      sortOrder: 0,
      labels: { create: [{ labelId: lblWork.id }, { labelId: lblDeepFocus.id }] },
    },
  });

  await prisma.task.create({
    data: {
      title: 'Review Kanban column drag-and-drop micro-interactions',
      priority: 2,
      dueDate: addDays(todayStart, 1),
      durationMinutes: 30,
      projectId: sharedSprint.id,
      sectionId: secReview.id,
      creatorId: alex.id,
      assigneeId: maya.id,
      sortOrder: 0,
      labels: { create: [{ labelId: lblWaiting.id }] },
    },
  });

  await prisma.task.create({
    data: {
      title: 'Prototype mobile bottom-sheet date & deadline picker',
      priority: 3,
      dueDate: addDays(todayStart, 3),
      projectId: sharedSprint.id,
      sectionId: secBacklog.id,
      creatorId: alex.id,
      assigneeId: alex.id,
      sortOrder: 0,
    },
  });

  // Inbox tasks & Upcoming tasks
  await prisma.task.create({
    data: {
      title: 'Read "Designing Data-Intensive Applications" Ch. 11',
      priority: 4,
      projectId: alexInbox.id,
      creatorId: alex.id,
      sortOrder: 0,
    },
  });

  await prisma.task.create({
    data: {
      title: 'Book train tickets for weekend mountain hike',
      priority: 2,
      dueDate: addDays(todayStart, 2),
      durationMinutes: 20,
      projectId: alexInbox.id,
      creatorId: alex.id,
      sortOrder: 1,
      labels: { create: [{ labelId: lblQuick.id }] },
    },
  });

  await prisma.task.create({
    data: {
      title: 'Order new ergonomic keycaps for home desk',
      priority: 4,
       projectId: personalProj.id,
      sectionId: secErrands.id,
      creatorId: alex.id,
      sortOrder: 2,
    },
  });

  await prisma.task.create({
    data: {
      title: 'Bi-weekly engineering architecture sync',
      priority: 2,
      dueDate: setMinutes(setHours(addDays(todayStart, 4), 11), 0),
      hasTime: true,
      durationMinutes: 60,
      recurrenceRule: 'every 2 weeks',
      projectId: workProj.id,
      creatorId: alex.id,
      assigneeId: alex.id,
      sortOrder: 2,
      labels: { create: [{ labelId: lblWork.id }] },
    },
  });

  // 7. Add Comments & Attachments on Shared Task
  await prisma.comment.create({
    data: {
      content:
        'Hey @Alex! Attached the wireframe specs—let us keep shortcut badges crisp on both Light and Dark themes.',
      taskId: sharedTask1.id,
      authorId: maya.id,
      attachments: {
        create: {
          fileName: 'command-palette-spec.md',
          fileUrl: 'data:text/markdown;base64,IyBDb21tYW5kIFBhbGV0dGUgU3BlYwotIEZ1enp5IGZpbHRlcgotIEtleWJvYXJkIG5hdmlnYXRpb24=',
          mimeType: 'text/markdown',
          fileSize: 64,
        },
      },
    },
  });

  // 8. Reminder for Alex
  await prisma.reminder.create({
    data: {
      remindAt: addDays(now, 1),
      taskId: parentLaunchTask.id,
      userId: alex.id,
    },
  });

  // 9. Seed 28 Days of Karma Logs for 7-Day & 4-Week Charts
  const dailyCounts = [
    4, 6, 5, 7, 3, 5, 6,
    5, 8, 6, 4, 7, 5, 5,
    6, 5, 7, 6, 8, 5, 4,
    5, 6, 7, 5, 8, 6, 4,
  ];
  for (let i = 27; i >= 0; i--) {
    const day = subDays(todayStart, i);
    const dateKey = format(day, 'yyyy-MM-dd');
    const done = dailyCounts[27 - i];
    await prisma.karmaLog.create({
      data: {
        dateKey,
        tasksDone: done,
        points: done * 10 + (done >= 5 ? 15 : 0),
        reason: done >= 5 ? 'daily_goal_bonus' : 'task_completed',
        userId: alex.id,
        createdAt: day,
      },
    });
  }

  // 10. Activity Logs & Notifications
  await prisma.activityLog.createMany({
    data: [
      {
        action: 'project_shared',
        entityType: 'project',
        entityId: sharedSprint.id,
        entityName: sharedSprint.name,
        metadata: JSON.stringify({ invited: 'maya@trime.app' }),
        projectId: sharedSprint.id,
        userId: alex.id,
        createdAt: subDays(now, 2),
      },
      {
        action: 'task_created',
        entityType: 'task',
        entityId: sharedTask1.id,
        entityName: sharedTask1.title,
        projectId: sharedSprint.id,
        userId: maya.id,
        createdAt: subDays(now, 1),
      },
      {
        action: 'task_completed',
        entityType: 'task',
        entityId: parentLaunchTask.id,
        entityName: 'Verify Light, Dark, Trime Red, Tangerine & Graphite contrast',
        projectId: launchSubProj.id,
        userId: alex.id,
        createdAt: now,
      },
      {
        action: 'task_updated',
        entityType: 'task',
        entityId: overdueTask1.id,
        entityName: overdueTask1.title,
        projectId: workProj.id,
        userId: alex.id,
        createdAt: now,
      },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        type: 'task_assigned',
        title: 'Maya Chen assigned you a task',
        body: 'Design interactive Command Palette (`Cmd+K`) empty state in #Design Sprint',
        linkUrl: `/projects/${sharedSprint.id}`,
        isRead: false,
        userId: alex.id,
      },
      {
        type: 'comment_mention',
        title: 'New comment from Maya Chen',
        body: '"Attached the wireframe specs—let us keep shortcut badges crisp..."',
        linkUrl: `/projects/${sharedSprint.id}`,
        isRead: false,
        userId: alex.id,
      },
    ],
  });

  // 11. Built-in Project Templates
  await prisma.projectTemplate.createMany({
    data: [
      {
        name: 'Product Launch Checklist',
        description: 'End-to-end GTM, QA, engineering freeze, and launch day playbook.',
        category: 'Work',
        icon: '🚀',
        payloadJson: JSON.stringify({
          color: '#dc4c3e',
          icon: '🚀',
          sections: [
            {
              name: '1. Pre-Launch QA',
              tasks: [
                { title: 'Run full regression & accessibility suite', priority: 1, dueOffsetDays: 1 },
                { title: 'Finalize pricing & billing webhooks', priority: 1, dueOffsetDays: 2 },
              ],
            },
            {
              name: '2. Announcement & Docs',
              tasks: [
                { title: 'Draft launch blog post & hero demo video', priority: 2, dueOffsetDays: 3 },
                { title: 'Prepare social & community threads', priority: 3, dueOffsetDays: 4 },
              ],
            },
            {
              name: '3. Launch Day',
              tasks: [
                { title: 'Deploy production release & monitor telemetry', priority: 1, dueOffsetDays: 5 },
              ],
            },
          ],
        }),
      },
      {
        name: 'Weekly GTD Review',
        description: 'Clear your head, zero your inboxes, and plan next week intentionally.',
        category: 'Personal',
        icon: '🧭',
        payloadJson: JSON.stringify({
          color: '#299438',
          icon: '🧭',
          sections: [
            {
              name: 'Get Clear',
              tasks: [
                { title: 'Process loose notes, physical desk & downloads folder', priority: 2, recurrenceRule: 'every fri' },
                { title: 'Bring Trime Inbox to zero', priority: 1, recurrenceRule: 'every fri' },
              ],
            },
            {
              name: 'Get Current',
              tasks: [
                { title: 'Review past 7 days calendar & upcoming 14 days', priority: 2, recurrenceRule: 'every fri' },
                { title: 'Follow up on all @waiting tasks', priority: 3, recurrenceRule: 'every fri' },
              ],
            },
          ],
        }),
      },
      {
        name: 'Agile Bug & Triage Board',
        description: 'Kanban-ready bug triage board with severity priorities.',
        category: 'Engineering',
        icon: '🐛',
        payloadJson: JSON.stringify({
          color: '#884dff',
          icon: '🐛',
          layout: 'board',
          sections: [
            {
              name: 'Reported',
              tasks: [
                { title: 'Investigate Safari date-input focus ring', priority: 2 },
                { title: 'Optimize large CSV import chunking', priority: 3 },
              ],
            },
            { name: 'Fixing', tasks: [] },
            { name: 'Verified', tasks: [] },
          ],
        }),
      },
    ],
  });

  console.log('✅ Trime seed completed! Accounts: alex@trime.app / maya@trime.app (password: password123)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
