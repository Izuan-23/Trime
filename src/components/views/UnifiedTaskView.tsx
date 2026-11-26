'use client';

import React, { useEffect } from 'react';
import { GroupByOption, ProjectDTO, TaskDTO, ViewPreferenceDTO } from '@/types/trime';
import { useWorkspace, useViewPreference } from '@/hooks/useWorkspace';
import { applyViewPreferencesAndGroup } from '@/lib/view-helpers';
import { ViewHeader } from '@/components/layout/ViewHeader';
import { ListView } from '@/components/views/ListView';
import { KanbanBoardView } from '@/components/views/KanbanBoardView';
import { CalendarView } from '@/components/views/CalendarView';
import { useUIStore } from '@/store/useUIStore';

interface UnifiedTaskViewProps {
  viewKey: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  rootTasks: TaskDTO[];
  activeProject?: ProjectDTO | null;
  defaultGroupBy?: GroupByOption;
  defaultDueDate?: string | null;
  preferenceDefaults?: Partial<ViewPreferenceDTO>;
  showProjectBadge?: boolean;
  bannerSlot?: React.ReactNode;
  headerRightSlot?: React.ReactNode;
}

export function UnifiedTaskView({
  viewKey,
  title,
  subtitle,
  icon,
  rootTasks,
  activeProject = null,
  defaultGroupBy = 'none',
  defaultDueDate = null,
  preferenceDefaults,
  showProjectBadge = true,
  bannerSlot,
  headerRightSlot,
}: UnifiedTaskViewProps) {
  const { data } = useWorkspace();
  const { preference, updatePreference } = useViewPreference(viewKey, preferenceDefaults);
  const setActiveViewKey = useUIStore((s) => s.setActiveViewKey);

  useEffect(() => {
    setActiveViewKey(viewKey);
  }, [viewKey, setActiveViewKey]);

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-content-muted">
        Loading workspace...
      </div>
    );
  }

  const groups = applyViewPreferencesAndGroup({
    tasks: rootTasks,
    preference,
    currentUserId: data.user.id,
    projects: data.projects,
    labels: data.labels,
    collaborators: data.collaborators,
    activeProject,
    defaultGroupBy,
  });

  const flatFilteredTasks = groups.flatMap((g) => g.tasks);

  return (
    <div className="flex-1 flex flex-col min-h-full">
      <ViewHeader
        title={title}
        subtitle={subtitle}
        icon={icon}
        preference={preference}
        onUpdatePreference={updatePreference}
        projectIdForShare={activeProject && !activeProject.isInbox ? activeProject.id : undefined}
        memberCount={activeProject?.members.length}
        rightSlot={headerRightSlot}
      />

      {bannerSlot}

      {preference.layout === 'list' && (
        <ListView
          groups={groups}
          allTasks={data.tasks}
          activeProject={activeProject}
          defaultDueDate={defaultDueDate}
          showProjectBadge={showProjectBadge}
        />
      )}

      {preference.layout === 'board' && (
        <KanbanBoardView
          groups={groups}
          allTasks={data.tasks}
          activeProject={activeProject}
        />
      )}

      {preference.layout === 'calendar' && (
        <CalendarView
          tasks={flatFilteredTasks}
          mode={preference.calendarMode}
          activeProject={activeProject}
        />
      )}
    </div>
  );
}
