export type ThemeName = 'trime-red' | 'light' | 'dark' | 'tangerine' | 'graphite';

export type ViewLayout = 'list' | 'board' | 'calendar';
export type CalendarMode = 'week' | 'month';
export type GroupByOption = 'none' | 'section' | 'dueDate' | 'priority' | 'label' | 'project' | 'assignee';
export type SortByOption = 'manual' | 'dueDate' | 'deadline' | 'priority' | 'alphabetical' | 'duration' | 'createdAt';

export interface UserSummaryDTO {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
}

export interface UserProfileDTO extends UserSummaryDTO {
  theme: ThemeName;
  soundEnabled: boolean;
  karmaPoints: number;
  dailyGoal: number;
  weeklyGoal: number;
  currentDailyStreak: number;
  bestDailyStreak: number;
  currentWeeklyStreak: number;
  bestWeeklyStreak: number;
  vacationMode: boolean;
  sidebarWidth: number;
}

export interface SectionDTO {
  id: string;
  name: string;
  sortOrder: number;
  isCollapsed: boolean;
  projectId: string;
}

export interface ProjectMemberDTO {
  id: string;
  role: string;
  userId: string;
  user: UserSummaryDTO;
}

export interface ProjectDTO {
  id: string;
  name: string;
  color: string;
  icon: string | null;
  isInbox: boolean;
  isFavorite: boolean;
  isArchived: boolean;
  isShared: boolean;
  isCollapsed: boolean;
  sortOrder: number;
  ownerId: string;
  parentId: string | null;
  sections: SectionDTO[];
  members: ProjectMemberDTO[];
}

export interface LabelDTO {
  id: string;
  name: string;
  color: string;
  isFavorite: boolean;
  sortOrder: number;
}

export interface AttachmentDTO {
  id: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export interface CommentDTO {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  author: UserSummaryDTO;
  attachments: AttachmentDTO[];
  createdAt: string;
}

export interface ReminderDTO {
  id: string;
  remindAt: string;
  isFired: boolean;
  taskId: string;
}

export interface TaskDTO {
  id: string;
  title: string;
  description: string;
  priority: 1 | 2 | 3 | 4;
  dueDate: string | null;
  hasTime: boolean;
  durationMinutes: number | null;
  deadline: string | null;
  recurrenceRule: string | null;
  isStrictRecurrence: boolean;
  isCompleted: boolean;
  completedAt: string | null;
  isCompletedForever: boolean;
  sortOrder: number;
  isCollapsed: boolean;
  projectId: string;
  sectionId: string | null;
  parentId: string | null;
  creatorId: string;
  assigneeId: string | null;
  assignee: UserSummaryDTO | null;
  labels: LabelDTO[];
  comments: CommentDTO[];
  reminders: ReminderDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface FilterDTO {
  id: string;
  name: string;
  query: string;
  color: string;
  isFavorite: boolean;
  sortOrder: number;
}

export interface ViewPreferenceDTO {
  viewKey: string;
  layout: ViewLayout;
  calendarMode: CalendarMode;
  groupBy: GroupByOption;
  sortBy: SortByOption;
  sortOrder: 'asc' | 'desc';
  filterQuery: string;
  showCompleted: boolean;
}

export interface NotificationDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ProjectTemplateDTO {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  payloadJson: string;
  userId: string | null;
}

export interface ActivityLogDTO {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  entityName: string;
  metadata: string | null;
  projectId: string | null;
  project: { id: string; name: string; color: string; icon: string | null } | null;
  user: UserSummaryDTO;
  createdAt: string;
}

export interface WorkspaceBootstrapDTO {
  user: UserProfileDTO;
  projects: ProjectDTO[];
  tasks: TaskDTO[];
  labels: LabelDTO[];
  filters: FilterDTO[];
  viewPreferences: Record<string, ViewPreferenceDTO>;
  notifications: NotificationDTO[];
  templates: ProjectTemplateDTO[];
  collaborators: UserSummaryDTO[];
}
