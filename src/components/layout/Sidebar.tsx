'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useQueryClient } from '@tanstack/react-query';
import { isBefore, isSameDay, startOfDay } from 'date-fns';
import {
  Plus,
  Search,
  Inbox,
  Calendar,
  CalendarDays,
  SlidersHorizontal,
  Activity,
  ChevronDown,
  ChevronRight,
  Star,
  Users,
  Bell,
  PanelLeftClose,
  Trophy,
  Palette,
  Download,
  Keyboard,
  LogOut,
  Palmtree,
  MoreHorizontal,
  FolderPlus,
  Share2,
  Archive,
  Sparkles,
  Volume2,
  VolumeX,
  Check,
} from 'lucide-react';
import { useWorkspace, useUpdateUserSettings, WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useUIStore } from '@/store/useUIStore';
import { ProjectDTO, ThemeName } from '@/types/trime';
import { getKarmaLevel } from '@/lib/karma/engine';

const THEMES: Array<{ id: ThemeName; label: string; swatch: string }> = [
  { id: 'trime-red', label: 'Trime Red', swatch: '#dc4c3e' },
  { id: 'light', label: 'Light', swatch: '#246fe0' },
  { id: 'dark', label: 'Dark', swatch: '#262626' },
  { id: 'tangerine', label: 'Tangerine', swatch: '#e67700' },
  { id: 'graphite', label: 'Graphite', swatch: '#4b5563' },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const { data } = useWorkspace();
  const updateSettings = useUpdateUserSettings();
  const push = usePushNotifications();

  const {
    sidebarOpen,
    mobileSidebarOpen,
    sidebarWidth,
    setSidebarOpen,
    setMobileSidebarOpen,
    setSidebarWidth,
    openQuickAdd,
    setCommandPaletteOpen,
    openProjectModal,
    setShareProjectId,
    setTemplatesModalOpen,
    setKarmaModalOpen,
    setShortcutsModalOpen,
    setImportExportModalOpen,
    pushToast,
  } = useUIStore();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [favOpen, setFavOpen] = useState(true);
  const [myProjectsOpen, setMyProjectsOpen] = useState(true);
  const [sharedOpen, setSharedOpen] = useState(true);
  const [projectMenuId, setProjectMenuId] = useState<string | null>(null);

  const isResizing = useRef(false);

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [pathname, setMobileSidebarOpen]);

  useEffect(() => {
    if (data?.user?.sidebarWidth) {
      setSidebarWidth(data.user.sidebarWidth);
    }
  }, [data?.user?.sidebarWidth, setSidebarWidth]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const nextWidth = Math.min(440, Math.max(210, e.clientX));
      setSidebarWidth(nextWidth);
    };
    const onMouseUp = () => {
      if (isResizing.current) {
        isResizing.current = false;
        document.body.style.cursor = '';
        updateSettings.mutate({ sidebarWidth: useUIStore.getState().sidebarWidth });
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [setSidebarWidth, updateSettings]);

  if (!data) return null;

  const { user, projects, tasks, labels, filters, notifications } = data;
  const openTasks = tasks.filter((t) => !t.isCompleted && !t.parentId);
  const todayStart = startOfDay(new Date());

  const inboxProject = projects.find((p) => p.isInbox && p.ownerId === user.id);
  const inboxCount = inboxProject
    ? openTasks.filter((t) => t.projectId === inboxProject.id).length
    : 0;

  const overdueCount = openTasks.filter(
    (t) => t.dueDate && isBefore(startOfDay(new Date(t.dueDate)), todayStart)
  ).length;
  const todayCount = openTasks.filter(
    (t) => t.dueDate && (isSameDay(new Date(t.dueDate), todayStart) || isBefore(startOfDay(new Date(t.dueDate)), todayStart))
  ).length;

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const karmaLevel = getKarmaLevel(user.karmaPoints);

  const activeProjects = projects.filter((p) => !p.isInbox && !p.isArchived);
  const personalProjects = activeProjects.filter((p) => !p.isShared && p.members.length <= 1);
  const sharedProjects = activeProjects.filter((p) => p.isShared || p.members.length > 1);

  const favProjects = activeProjects.filter((p) => p.isFavorite);
  const favFilters = filters.filter((f) => f.isFavorite);
  const favLabels = labels.filter((l) => l.isFavorite);
  const hasFavorites = favProjects.length > 0 || favFilters.length > 0 || favLabels.length > 0;

  const projectTaskCount = (projId: string) =>
    openTasks.filter((t) => t.projectId === projId).length;

  async function toggleProjectCollapse(proj: ProjectDTO) {
    await fetch(`/api/projects/${proj.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCollapsed: !proj.isCollapsed }),
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  async function toggleProjectFavorite(proj: ProjectDTO) {
    await fetch(`/api/projects/${proj.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFavorite: !proj.isFavorite }),
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  async function archiveProject(proj: ProjectDTO) {
    await fetch(`/api/projects/${proj.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isArchived: true }),
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({ message: `Archived #${proj.name}` });
  }

  async function saveProjectAsTemplate(proj: ProjectDTO) {
    await fetch('/api/projects/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_from_project',
        projectId: proj.id,
        name: `${proj.name} Template`,
      }),
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({ message: `Saved "${proj.name}" to Templates` });
  }

  async function markAllNotificationsRead() {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  function renderProjectTree(list: ProjectDTO[], parentId: string | null = null, depth = 0) {
    const nodes = list.filter((p) =>
      parentId === null
        ? !p.parentId || !list.some((x) => x.id === p.parentId)
        : p.parentId === parentId
    );

    return nodes.map((proj) => {
      const children = list.filter((c) => c.parentId === proj.id);
      const isActive = pathname === `/projects/${proj.id}`;
      const count = projectTaskCount(proj.id);

      return (
        <div key={proj.id}>
          <div
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={`group relative flex items-center justify-between rounded-lg pr-2 py-1.5 text-sm transition ${
              isActive
                ? 'bg-brand-soft text-brand font-medium'
                : 'text-content-primary hover:bg-surface-hover'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {children.length > 0 ? (
                <button
                  type="button"
                  onClick={() => toggleProjectCollapse(proj)}
                  className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 text-content-muted"
                >
                  {proj.isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4" />
              )}

              <Link
                href={`/projects/${proj.id}`}
                onClick={() => setMobileSidebarOpen(false)}
                className="flex items-center gap-2 min-w-0 flex-1"
              >
                {proj.icon ? (
                  <span className="text-sm leading-none shrink-0">{proj.icon}</span>
                ) : (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: proj.color }}
                  />
                )}
                <span className="truncate">{proj.name}</span>
              </Link>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {count > 0 && (
                <span className="text-xs text-content-muted group-hover:hidden">{count}</span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setProjectMenuId(projectMenuId === proj.id ? null : proj.id);
                }}
                className="hidden group-hover:flex p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-content-secondary"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>

            {projectMenuId === proj.id && (
              <div
                onMouseLeave={() => setProjectMenuId(null)}
                className="absolute right-2 top-8 z-40 w-48 rounded-xl border border-line-strong bg-surface-elevated shadow-popover py-1 text-xs text-content-primary"
              >
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuId(null);
                    openProjectModal({ editProject: proj });
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  Edit project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuId(null);
                    openProjectModal({ parentId: proj.id });
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  <FolderPlus className="w-3.5 h-3.5" /> Add sub-project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuId(null);
                    setShareProjectId(proj.id);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuId(null);
                    toggleProjectFavorite(proj);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  <Star className="w-3.5 h-3.5" />
                  {proj.isFavorite ? 'Remove favorite' : 'Add to favorites'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuId(null);
                    saveProjectAsTemplate(proj);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-left"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Save as template
                </button>
                <div className="my-1 border-t border-line-subtle" />
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuId(null);
                    archiveProject(proj);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover text-red-600 text-left"
                >
                  <Archive className="w-3.5 h-3.5" /> Archive project
                </button>
              </div>
            )}
          </div>

          {!proj.isCollapsed && children.length > 0 && renderProjectTree(list, proj.id, depth + 1)}
        </div>
      );
    });
  }

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <aside
      style={{ width: sidebarOpen ? `${sidebarWidth}px` : '0px' }}
      className={`relative flex flex-col h-full bg-surface-sidebar border-r border-line-subtle select-none shrink-0 transition-[width] duration-150 ${
        sidebarOpen ? 'overflow-visible' : 'overflow-hidden border-r-0'
      }`}
    >
      {/* Header: User Profile, Notifications Bell & Collapse */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2 gap-1">
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-hover transition max-w-[180px]"
          >
            <span
              className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm"
              style={{ backgroundColor: user.avatarColor }}
            >
              {initials}
            </span>
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1">
                <span className="text-sm font-semibold truncate">{user.name.split(' ')[0]}</span>
                <ChevronDown className="w-3.5 h-3.5 text-content-muted shrink-0" />
              </div>
            </div>
          </button>

          {userMenuOpen && (
            <div
              onMouseLeave={() => setUserMenuOpen(false)}
              className="absolute left-0 top-11 z-50 w-64 rounded-xl border border-line-strong bg-surface-elevated shadow-modal p-2 text-xs space-y-1"
            >
              {/* Karma Banner */}
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  setKarmaModalOpen(true);
                }}
                className="w-full flex items-center justify-between rounded-lg bg-surface-sidebar hover:bg-surface-hover p-2.5 transition text-left"
              >
                <div>
                  <div className="font-semibold text-sm flex items-center gap-1.5">
                    <span>{karmaLevel.badge}</span>
                    <span>{user.name}</span>
                  </div>
                  <div className="text-[11px] text-content-secondary mt-0.5">
                    {karmaLevel.name} · {user.karmaPoints.toLocaleString()} Karma
                  </div>
                </div>
                <Trophy className="w-4 h-4 text-amber-500" />
              </button>

              {/* Vacation Mode Quick Toggle */}
              <button
                type="button"
                onClick={() => updateSettings.mutate({ vacationMode: !user.vacationMode })}
                className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-surface-hover transition"
              >
                <span className="flex items-center gap-2">
                  <Palmtree className="w-4 h-4 text-emerald-500" />
                  Vacation Mode
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                    user.vacationMode
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : 'bg-surface-hover text-content-muted'
                  }`}
                >
                  {user.vacationMode ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Completion Sound Toggle */}
              <button
                type="button"
                onClick={() => updateSettings.mutate({ soundEnabled: !user.soundEnabled })}
                className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-surface-hover transition"
              >
                <span className="flex items-center gap-2">
                  {user.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-brand" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-content-muted" />
                  )}
                  Completion Sound
                </span>
                <span className="text-[10px] text-content-muted font-semibold">
                  {user.soundEnabled ? 'Enabled' : 'Muted'}
                </span>
              </button>

              {/* Theme Switcher */}
              <div className="px-2.5 py-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-content-muted mb-1.5">
                  <Palette className="w-3.5 h-3.5" /> Theme
                </div>
                <div className="flex items-center gap-1.5">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      title={t.label}
                      onClick={() => updateSettings.mutate({ theme: t.id })}
                      className="w-6 h-6 rounded-full flex items-center justify-center border border-black/15 transition transform hover:scale-110"
                      style={{ backgroundColor: t.swatch }}
                    >
                      {user.theme === t.id && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-line-subtle my-1" />

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  router.push('/activity');
                }}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-surface-hover transition"
              >
                <Activity className="w-4 h-4 text-content-secondary" /> Activity Log
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  setTemplatesModalOpen(true);
                }}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-surface-hover transition"
              >
                <Sparkles className="w-4 h-4 text-content-secondary" /> Project Templates
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  setImportExportModalOpen(true);
                }}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-surface-hover transition"
              >
                <Download className="w-4 h-4 text-content-secondary" /> Import / Export (CSV & JSON)
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  setShortcutsModalOpen(true);
                }}
                className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-surface-hover transition"
              >
                <span className="flex items-center gap-2">
                  <Keyboard className="w-4 h-4 text-content-secondary" /> Keyboard Shortcuts
                </span>
                <kbd className="rounded bg-surface-hover px-1.5 py-0.5 text-[10px] font-mono">?</kbd>
              </button>

              <div className="border-t border-line-subtle my-1" />

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-surface-hover text-red-600 transition"
              >
                <LogOut className="w-4 h-4" /> Log out
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          {/* Karma Quick Pill */}
          <button
            type="button"
            onClick={() => setKarmaModalOpen(true)}
            title="Trime Karma & Goals"
            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-content-secondary hover:bg-surface-hover transition"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>{user.karmaPoints}</span>
          </button>

          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setUserMenuOpen(false);
              }}
              className="relative p-1.5 rounded-lg text-content-secondary hover:bg-surface-hover transition"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#dc4c3e]" />
              )}
            </button>

            {notifOpen && (
              <div
                onMouseLeave={() => setNotifOpen(false)}
                className="absolute left-0 sm:left-auto sm:right-0 top-9 z-50 w-80 rounded-xl border border-line-strong bg-surface-elevated shadow-modal overflow-hidden"
              >
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-line-subtle">
                  <span className="text-xs font-bold">Notifications</span>
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-semibold text-brand hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="px-3.5 py-2.5 bg-surface-sidebar border-b border-line-subtle flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-content-secondary">
                    Phone Popups:{' '}
                    <strong className={push.isSubscribed ? 'text-emerald-600' : 'text-content-muted'}>
                      {push.isSubscribed ? 'ON' : 'OFF'}
                    </strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {push.isSubscribed ? (
                      <>
                        <button
                          type="button"
                          disabled={push.loading}
                          onClick={() => void push.sendTestPush()}
                          className="rounded-md bg-brand text-white px-2 py-1 font-semibold hover:bg-brand-hover disabled:opacity-50"
                        >
                          Test Push
                        </button>
                        <button
                          type="button"
                          disabled={push.loading}
                          onClick={() => void push.disablePush()}
                          className="rounded-md bg-surface-hover text-content-secondary px-2 py-1 font-semibold"
                        >
                          Off
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={push.loading}
                        onClick={() => void push.enablePush()}
                        className="rounded-md bg-brand text-white px-2.5 py-1 font-semibold hover:bg-brand-hover disabled:opacity-50"
                      >
                        {push.loading ? 'Enabling...' : 'Enable'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-line-subtle">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-content-muted">
                      You&apos;re all caught up!
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          if (n.linkUrl) router.push(n.linkUrl);
                          setNotifOpen(false);
                        }}
                        className={`px-3.5 py-2.5 text-xs cursor-pointer hover:bg-surface-hover transition ${
                          !n.isRead ? 'bg-brand-soft/40' : ''
                        }`}
                      >
                        <div className="font-semibold text-content-primary">{n.title}</div>
                        <div className="text-content-secondary mt-0.5 line-clamp-2">{n.body}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              setMobileSidebarOpen(false);
            }}
            className="p-1.5 rounded-lg text-content-secondary hover:bg-surface-hover transition"
            title="Toggle sidebar (M)"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-6 space-y-4">
        {/* Quick Add + Command Palette */}
        <div className="space-y-0.5 pt-1">
          <button
            type="button"
            onClick={() => openQuickAdd()}
            className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 text-sm font-semibold text-brand hover:bg-surface-hover transition group"
          >
            <span className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-brand text-white flex items-center justify-center shadow-sm">
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </span>
              Add task
            </span>
            <kbd className="hidden group-hover:inline-block text-[10px] font-mono text-content-muted bg-surface-card border border-line-subtle rounded px-1.5 py-0.5">
              Q
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-content-primary hover:bg-surface-hover transition group"
          >
            <span className="flex items-center gap-2.5">
              <Search className="w-4 h-4 text-content-secondary ml-1" />
              Search & Commands
            </span>
            <kbd className="text-[10px] font-mono text-content-muted bg-surface-card border border-line-subtle rounded px-1.5 py-0.5">
              /
            </kbd>
          </button>

          {/* Primary Views */}
          <Link
            href="/inbox"
            onClick={() => setMobileSidebarOpen(false)}
            className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition ${
              pathname === '/inbox'
                ? 'bg-brand-soft text-brand font-medium'
                : 'text-content-primary hover:bg-surface-hover'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Inbox className="w-4 h-4 text-[#246fe0] ml-1" />
              Inbox
            </span>
            {inboxCount > 0 && <span className="text-xs text-content-muted">{inboxCount}</span>}
          </Link>

          <Link
            href="/today"
            onClick={() => setMobileSidebarOpen(false)}
            className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition ${
              pathname === '/today'
                ? 'bg-brand-soft text-brand font-medium'
                : 'text-content-primary hover:bg-surface-hover'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-[#299438] ml-1" />
              Today
            </span>
            {todayCount > 0 && (
              <span
                className={`text-xs font-medium ${
                  overdueCount > 0 ? 'text-[#dc4c3e]' : 'text-content-muted'
                }`}
              >
                {todayCount}
              </span>
            )}
          </Link>

          <Link
            href="/upcoming"
            onClick={() => setMobileSidebarOpen(false)}
            className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition ${
              pathname === '/upcoming'
                ? 'bg-brand-soft text-brand font-medium'
                : 'text-content-primary hover:bg-surface-hover'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <CalendarDays className="w-4 h-4 text-[#884dff] ml-1" />
              Upcoming
            </span>
          </Link>

          <Link
            href="/filters-labels"
            onClick={() => setMobileSidebarOpen(false)}
            className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition ${
              pathname.startsWith('/filters-labels')
                ? 'bg-brand-soft text-brand font-medium'
                : 'text-content-primary hover:bg-surface-hover'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-[#eb8909] ml-1" />
              Filters & Labels
            </span>
          </Link>
        </div>

        {/* Favorites */}
        {hasFavorites && (
          <div>
            <button
              type="button"
              onClick={() => setFavOpen((v) => !v)}
              className="w-full flex items-center justify-between px-2 py-1 text-xs font-bold uppercase tracking-wider text-content-muted hover:text-content-primary"
            >
              <span>Favorites</span>
              {favOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {favOpen && (
              <div className="mt-0.5 space-y-0.5">
                {favProjects.map((p) => (
                  <Link
                    key={`fav-p-${p.id}`}
                    href={`/projects/${p.id}`}
                    onClick={() => setMobileSidebarOpen(false)}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition ${
                      pathname === `/projects/${p.id}`
                        ? 'bg-brand-soft text-brand font-medium'
                        : 'text-content-primary hover:bg-surface-hover'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      {p.icon ? (
                        <span className="text-sm">{p.icon}</span>
                      ) : (
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      )}
                      <span className="truncate">{p.name}</span>
                    </span>
                    {projectTaskCount(p.id) > 0 && (
                      <span className="text-xs text-content-muted">{projectTaskCount(p.id)}</span>
                    )}
                  </Link>
                ))}
                {favFilters.map((f) => (
                  <Link
                    key={`fav-f-${f.id}`}
                    href={`/filters-labels/filters/${f.id}`}
                    onClick={() => setMobileSidebarOpen(false)}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition ${
                      pathname === `/filters-labels/filters/${f.id}`
                        ? 'bg-brand-soft text-brand font-medium'
                        : 'text-content-primary hover:bg-surface-hover'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-sm rotate-45" style={{ backgroundColor: f.color }} />
                    <span className="truncate">{f.name}</span>
                  </Link>
                ))}
                {favLabels.map((l) => (
                  <Link
                    key={`fav-l-${l.id}`}
                    href={`/filters-labels/labels/${l.id}`}
                    onClick={() => setMobileSidebarOpen(false)}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition ${
                      pathname === `/filters-labels/labels/${l.id}`
                        ? 'bg-brand-soft text-brand font-medium'
                        : 'text-content-primary hover:bg-surface-hover'
                    }`}
                  >
                    <span className="text-xs font-bold" style={{ color: l.color }}>
                      @
                    </span>
                    <span className="truncate">{l.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* My Projects */}
        <div>
          <div className="flex items-center justify-between px-2 py-1 group">
            <Link
              href="/projects"
              className="text-xs font-bold uppercase tracking-wider text-content-muted hover:text-content-primary"
            >
              My Projects
            </Link>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => openProjectModal()}
                className="p-1 rounded hover:bg-surface-hover text-content-muted hover:text-content-primary"
                title="Add project"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMyProjectsOpen((v) => !v)}
                className="p-1 rounded hover:bg-surface-hover text-content-muted hover:text-content-primary"
              >
                {myProjectsOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
          {myProjectsOpen && <div className="mt-0.5 space-y-0.5">{renderProjectTree(personalProjects)}</div>}
        </div>

        {/* Shared Projects */}
        {sharedProjects.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setSharedOpen((v) => !v)}
              className="w-full flex items-center justify-between px-2 py-1 text-xs font-bold uppercase tracking-wider text-content-muted hover:text-content-primary"
            >
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Shared Projects
              </span>
              {sharedOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {sharedOpen && <div className="mt-0.5 space-y-0.5">{renderProjectTree(sharedProjects)}</div>}
          </div>
        )}
      </div>

      {/* Drag Resize Handle */}
      {sidebarOpen && (
        <div
          onMouseDown={() => {
            isResizing.current = true;
            document.body.style.cursor = 'col-resize';
          }}
          className="hidden md:block absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-brand/40 transition"
        />
      )}
    </aside>
  );

  return (
    <>
      {/* Desktop Resizable Sidebar */}
      <div className="hidden md:flex h-full">{sidebarContent}</div>

      {/* Mobile Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 h-full flex" style={{ width: '280px' }}>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
