import { prisma } from '@/lib/prisma';
import { sendPushToUser } from '@/lib/push/sender';

const globalForScheduler = globalThis as unknown as {
  __trimeReminderSchedulerInterval?: ReturnType<typeof setInterval>;
};

export async function dispatchDueReminders() {
  try {
    const now = new Date();
    const dueReminders = await prisma.reminder.findMany({
      where: {
        isFired: false,
        remindAt: { lte: now },
      },
      include: {
        task: true,
      },
      take: 50,
    });

    for (const rem of dueReminders) {
      // Atomically claim the reminder so it never fires twice across scheduler & client poll
      const claimed = await prisma.reminder.updateMany({
        where: { id: rem.id, isFired: false },
        data: { isFired: true },
      });

      if (claimed.count !== 1) continue;
      if (rem.task.isCompleted) continue;

      const linkUrl = `/projects/${rem.task.projectId}?task=${rem.task.id}`;

      await prisma.notification.create({
        data: {
          type: 'reminder_due',
          title: '⏰ Task Reminder',
          body: rem.task.title,
          linkUrl,
          userId: rem.userId,
        },
      });

      await sendPushToUser(rem.userId, {
        title: '⏰ Trime Reminder',
        body: rem.task.title,
        url: linkUrl,
        tag: `trime-rem-${rem.id}`,
      });
    }
  } catch (err) {
    console.error('[Trime Push Scheduler] Error dispatching due reminders:', err);
  }
}

export function ensureReminderSchedulerStarted() {
  if (globalForScheduler.__trimeReminderSchedulerInterval) return;

  // Run once shortly after startup, then every 15 seconds
  setTimeout(() => {
    void dispatchDueReminders();
  }, 3000);

  globalForScheduler.__trimeReminderSchedulerInterval = setInterval(() => {
    void dispatchDueReminders();
  }, 15_000);
}
