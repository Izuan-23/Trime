'use client';

import React from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { CommandPalette } from '@/components/modals/CommandPalette';
import { ProjectAndShareModals } from '@/components/modals/ProjectAndShareModals';
import { KarmaModal } from '@/components/modals/KarmaModal';
import { ShortcutsModal } from '@/components/modals/ShortcutsModal';
import { ImportExportModal } from '@/components/modals/ImportExportModal';
import { QuickAddModal } from '@/components/tasks/QuickAddModal';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { BulkActionBar } from '@/components/tasks/BulkActionBar';
import { UndoToastHost } from '@/components/ui/UndoToastHost';
import { PushNotificationBanner } from '@/components/pwa/PushNotificationBanner';
import { useReminderPoller } from '@/hooks/useReminderPoller';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

export function AppShellClient({ children }: { children: React.ReactNode }) {
  useReminderPoller();
  useKeyboardShortcuts();

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-surface-base text-content-primary pt-[env(safe-area-inset-top)]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto relative pb-16 md:pb-0">
        <PushNotificationBanner />
        {children}
      </div>
      <MobileBottomNav />
      <QuickAddModal />
      <TaskDetailDrawer />
      <BulkActionBar />
      <CommandPalette />
      <ProjectAndShareModals />
      <KarmaModal />
      <ShortcutsModal />
      <ImportExportModal />
      <UndoToastHost />
    </div>
  );
}
