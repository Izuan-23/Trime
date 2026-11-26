export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { ensureReminderSchedulerStarted } = await import('@/lib/push/scheduler');
    ensureReminderSchedulerStarted();
  }
}
