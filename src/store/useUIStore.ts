'use client';

import { create } from 'zustand';
import { ProjectDTO } from '@/types/trime';

export interface UndoableAction {
  id: string;
  label: string;
  undo: () => Promise<void> | void;
  redo?: () => Promise<void> | void;
}

export interface ToastItem {
  id: string;
  message: string;
  type?: 'default' | 'success' | 'karma';
  undoAction?: UndoableAction;
}

interface QuickAddDefaults {
  projectId?: string | null;
  sectionId?: string | null;
  dueDate?: string | null;
  parentId?: string | null;
}

interface UIState {
  sidebarOpen: boolean;
  mobileSidebarOpen: boolean;
  sidebarWidth: number;
  activeViewKey: string;

  activeTaskId: string | null;
  quickAddOpen: boolean;
  quickAddDefaults: QuickAddDefaults;
  commandPaletteOpen: boolean;

  projectModal: {
    open: boolean;
    editProject?: ProjectDTO | null;
    parentId?: string | null;
  };
  shareProjectId: string | null;
  templatesModalOpen: boolean;
  karmaModalOpen: boolean;
  shortcutsModalOpen: boolean;
  importExportModalOpen: boolean;

  selectedTaskIds: string[];
  toasts: ToastItem[];
  undoStack: UndoableAction[];
  redoStack: UndoableAction[];

  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setActiveViewKey: (viewKey: string) => void;

  setActiveTaskId: (id: string | null) => void;
  openQuickAdd: (defaults?: QuickAddDefaults) => void;
  closeQuickAdd: () => void;
  setCommandPaletteOpen: (open: boolean) => void;

  openProjectModal: (opts?: { editProject?: ProjectDTO | null; parentId?: string | null }) => void;
  closeProjectModal: () => void;
  setShareProjectId: (id: string | null) => void;
  setTemplatesModalOpen: (open: boolean) => void;
  setKarmaModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setImportExportModalOpen: (open: boolean) => void;

  toggleSelectTask: (id: string) => void;
  setSelectedTasks: (ids: string[]) => void;
  clearSelectedTasks: () => void;

  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  triggerUndo: (action?: UndoableAction) => Promise<void>;
  triggerRedo: () => Promise<void>;
}

export const useUIStore = create<UIState>((set, get) => ({
  sidebarOpen: true,
  mobileSidebarOpen: false,
  sidebarWidth: 280,
  activeViewKey: 'today',

  activeTaskId: null,
  quickAddOpen: false,
  quickAddDefaults: {},
  commandPaletteOpen: false,

  projectModal: { open: false, editProject: null, parentId: null },
  shareProjectId: null,
  templatesModalOpen: false,
  karmaModalOpen: false,
  shortcutsModalOpen: false,
  importExportModalOpen: false,

  selectedTaskIds: [],
  toasts: [],
  undoStack: [],
  redoStack: [],

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  setSidebarWidth: (width) => set({ sidebarWidth: Math.min(440, Math.max(210, width)) }),
  setActiveViewKey: (viewKey) => set({ activeViewKey: viewKey }),

  setActiveTaskId: (id) => set({ activeTaskId: id }),
  openQuickAdd: (defaults = {}) => set({ quickAddOpen: true, quickAddDefaults: defaults }),
  closeQuickAdd: () => set({ quickAddOpen: false, quickAddDefaults: {} }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

  openProjectModal: (opts = {}) =>
    set({
      projectModal: {
        open: true,
        editProject: opts.editProject ?? null,
        parentId: opts.parentId ?? null,
      },
    }),
  closeProjectModal: () =>
    set({ projectModal: { open: false, editProject: null, parentId: null } }),
  setShareProjectId: (id) => set({ shareProjectId: id }),
  setTemplatesModalOpen: (open) => set({ templatesModalOpen: open }),
  setKarmaModalOpen: (open) => set({ karmaModalOpen: open }),
  setShortcutsModalOpen: (open) => set({ shortcutsModalOpen: open }),
  setImportExportModalOpen: (open) => set({ importExportModalOpen: open }),

  toggleSelectTask: (id) =>
    set((s) => ({
      selectedTaskIds: s.selectedTaskIds.includes(id)
        ? s.selectedTaskIds.filter((x) => x !== id)
        : [...s.selectedTaskIds, id],
    })),
  setSelectedTasks: (ids) => set({ selectedTaskIds: ids }),
  clearSelectedTasks: () => set({ selectedTaskIds: [] }),

  pushToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { ...toast, id }],
      undoStack: toast.undoAction ? [...s.undoStack.slice(-19), toast.undoAction] : s.undoStack,
      redoStack: toast.undoAction ? [] : s.redoStack,
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 6000);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),

  triggerUndo: async (explicitAction) => {
    const state = get();
    const action = explicitAction ?? state.undoStack[state.undoStack.length - 1];
    if (!action) return;

    await action.undo();
    set((s) => ({
      undoStack: s.undoStack.filter((a) => a.id !== action.id),
      redoStack: action.redo ? [...s.redoStack, action] : s.redoStack,
      toasts: s.toasts.filter((t) => t.undoAction?.id !== action.id),
    }));
    get().pushToast({ message: `Undid: ${action.label}` });
  },

  triggerRedo: async () => {
    const state = get();
    const action = state.redoStack[state.redoStack.length - 1];
    if (!action || !action.redo) return;

    await action.redo();
    set((s) => ({
      redoStack: s.redoStack.slice(0, -1),
      undoStack: [...s.undoStack, action],
    }));
    get().pushToast({ message: `Redid: ${action.label}` });
  },
}));
