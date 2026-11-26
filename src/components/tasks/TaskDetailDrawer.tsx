'use client';

import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useQueryClient } from '@tanstack/react-query';
import { addMinutes, format } from 'date-fns';
import {
  X,
  Check,
  CheckCheck,
  Calendar,
  Repeat,
  Clock,
  Target,
  Flag,
  Tag,
  UserPlus,
  Bell,
  Paperclip,
  Send,
  Copy,
  Link2,
  Trash2,
  Plus,
  GitBranch,
  Hash,
  FileText,
} from 'lucide-react';
import {
  useWorkspace,
  useCompleteTask,
  useUpdateTask,
  useDeleteTask,
  WORKSPACE_QUERY_KEY,
} from '@/hooks/useWorkspace';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useUIStore } from '@/store/useUIStore';
import { TaskItem } from '@/components/tasks/TaskItem';
import { TaskComposer } from '@/components/tasks/TaskComposer';

export function TaskDetailDrawer() {
  const qc = useQueryClient();
  const { data } = useWorkspace();
  const completeTask = useCompleteTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const push = usePushNotifications();

  const { activeTaskId, setActiveTaskId, pushToast } = useUIStore();

  const task = data?.tasks.find((t) => t.id === activeTaskId) ?? null;

  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);

  const [recurrenceDraft, setRecurrenceDraft] = useState('');
  const [newLabelName, setNewLabelName] = useState('');

  const [commentText, setCommentText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<
    Array<{ fileName: string; fileUrl: string; mimeType: string; fileSize: number }>
  >([]);

  const [reminderInput, setReminderInput] = useState('');

  useEffect(() => {
    if (task) {
      setTitleDraft(task.title);
      setDescDraft(task.description);
      setRecurrenceDraft(task.recurrenceRule || '');
      setEditingDesc(false);
      setAddingSubtask(false);
    }
  }, [task?.id, task?.title, task?.description, task?.recurrenceRule]);

  if (!activeTaskId || !task || !data) return null;

  const project = data.projects.find((p) => p.id === task.projectId);
  const subtasks = data.tasks
    .filter((t) => t.parentId === task.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const completedSubs = subtasks.filter((s) => s.isCompleted).length;

  function saveTitle() {
    if (titleDraft.trim() && titleDraft.trim() !== task!.title) {
      updateTask.mutate({ id: task!.id, data: { title: titleDraft.trim() } });
    }
  }

  function saveDescription() {
    updateTask.mutate({ id: task!.id, data: { description: descDraft } });
    setEditingDesc(false);
  }

  function saveRecurrence() {
    const clean = recurrenceDraft.trim();
    updateTask.mutate({
      id: task!.id,
      data: {
        recurrenceRule: clean || null,
        isStrictRecurrence: /^every!/i.test(clean),
      },
    });
  }

  function toggleLabel(labelId: string) {
    const currentIds = task!.labels.map((l) => l.id);
    const nextIds = currentIds.includes(labelId)
      ? currentIds.filter((x) => x !== labelId)
      : [...currentIds, labelId];
    updateTask.mutate({ id: task!.id, data: { labelIds: nextIds } });
  }

  async function handleCreateInlineLabel(e: React.FormEvent) {
    e.preventDefault();
    const clean = newLabelName.trim().replace(/^@/, '');
    if (!clean) return;
    const res = await fetch('/api/labels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: clean, color: '#eb8909' }),
    });
    if (res.ok) {
      const created = await res.json();
      setNewLabelName('');
      const nextIds = [...task!.labels.map((l) => l.id), created.id];
      updateTask.mutate({ id: task!.id, data: { labelIds: nextIds } });
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    }
  }

  function handleFileAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPendingAttachments((prev) => [
            ...prev,
            {
              fileName: file.name,
              fileUrl: reader.result as string,
              mimeType: file.type || 'application/octet-stream',
              fileSize: file.size,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  }

  async function handleSubmitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim() && pendingAttachments.length === 0) return;

    await fetch(`/api/tasks/${task!.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: commentText,
        attachments: pendingAttachments,
      }),
    });

    setCommentText('');
    setPendingAttachments([]);
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  async function handleAddReminder(remindAtIso: string) {
    await fetch(`/api/tasks/${task!.id}/reminders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remindAt: remindAtIso }),
    });
    setReminderInput('');
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({ message: 'Reminder added' });
  }

  async function handleDeleteReminder(reminderId: string) {
    await fetch(`/api/tasks/${task!.id}/reminders?reminderId=${reminderId}`, {
      method: 'DELETE',
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  async function handleDuplicateTask() {
    await fetch(`/api/tasks/${task!.id}/duplicate`, { method: 'POST' });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({ message: `Duplicated "${task!.title}"` });
  }

  return (
    <div
      onClick={() => setActiveTaskId(null)}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[86vh] rounded-2xl border border-line-strong bg-surface-elevated shadow-modal flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-line-subtle text-xs">
          <div className="flex items-center gap-2 text-content-secondary font-medium">
            <Hash className="w-3.5 h-3.5" style={{ color: project?.color || '#808080' }} />
            <span>{project?.name || 'Inbox'}</span>
            {task.parentId && (
              <button
                type="button"
                onClick={() => setActiveTaskId(task.parentId!)}
                className="text-brand hover:underline"
              >
                (↑ View parent task)
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {task.recurrenceRule && !task.isCompleted && (
              <button
                type="button"
                onClick={() => {
                  completeTask.mutate({
                    id: task.id,
                    completed: true,
                    mode: 'complete_forever',
                  });
                  setActiveTaskId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 font-semibold hover:bg-emerald-500/20 transition"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Complete forever
              </button>
            )}

            <button
              type="button"
              onClick={handleDuplicateTask}
              className="p-1.5 rounded-lg hover:bg-surface-hover text-content-secondary"
              title="Duplicate task"
            >
              <Copy className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `${window.location.origin}/projects/${task.projectId}?task=${task.id}`
                );
                pushToast({ message: 'Task link copied' });
              }}
              className="p-1.5 rounded-lg hover:bg-surface-hover text-content-secondary"
              title="Copy task link"
            >
              <Link2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => deleteTask.mutate(task.id)}
              className="p-1.5 rounded-lg hover:bg-surface-hover text-red-600"
              title="Delete task"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTaskId(null)}
              className="p-1.5 rounded-lg hover:bg-surface-hover text-content-secondary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Split Body */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Main Content: Title, Markdown Description, Subtasks, Comments */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {/* Title + Completion Ring */}
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() =>
                  completeTask.mutate({
                    id: task.id,
                    completed: !task.isCompleted,
                    mode: 'complete',
                  })
                }
                className={`mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                  task.isCompleted
                    ? 'bg-content-muted border-content-muted text-white'
                    : task.priority === 1
                      ? 'border-[#dc4c3e] text-[#dc4c3e]'
                      : task.priority === 2
                        ? 'border-[#eb8909] text-[#eb8909]'
                        : task.priority === 3
                          ? 'border-[#246fe0] text-[#246fe0]'
                          : 'border-content-muted'
                }`}
              >
                {task.isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </button>

              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={saveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                className={`flex-1 bg-transparent text-xl font-bold outline-none ${
                  task.isCompleted ? 'line-through text-content-muted' : 'text-content-primary'
                }`}
              />
            </div>

            {/* Markdown Description */}
            <div className="pl-8">
              {editingDesc ? (
                <div className="rounded-xl border border-line-strong bg-surface-card p-3 space-y-2">
                  <textarea
                    autoFocus
                    rows={4}
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    placeholder="Write Markdown notes, checklists, links, or code snippets..."
                    className="w-full bg-transparent text-sm outline-none resize-y"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDescDraft(task.description);
                        setEditingDesc(false);
                      }}
                      className="rounded-lg bg-surface-hover px-3 py-1 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveDescription}
                      className="rounded-lg bg-brand text-white px-3 py-1 text-xs font-semibold"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => setEditingDesc(true)}
                  className="rounded-xl border border-transparent hover:border-line-subtle hover:bg-surface-hover/50 p-2.5 -ml-2.5 cursor-text transition min-h-[42px]"
                >
                  {task.description ? (
                    <div className="markdown-body text-sm text-content-primary">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {task.description}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <span className="flex items-center gap-2 text-sm text-content-muted">
                      <FileText className="w-4 h-4" /> Add Markdown description...
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Nested Sub-tasks */}
            <div className="pl-8 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-content-secondary">
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Sub-tasks</span>
                  {subtasks.length > 0 && (
                    <span className="rounded-full bg-surface-hover px-2 py-0.5 text-[11px]">
                      {completedSubs}/{subtasks.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setAddingSubtask((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add sub-task
                </button>
              </div>

              {subtasks.length > 0 && (
                <div className="w-full h-1.5 rounded-full bg-surface-hover overflow-hidden">
                  <div
                    className="h-full bg-brand transition-all"
                    style={{ width: `${Math.round((completedSubs / subtasks.length) * 100)}%` }}
                  />
                </div>
              )}

              <div className="divide-y divide-line-subtle">
                {subtasks.map((sub) => (
                  <TaskItem
                    key={sub.id}
                    task={sub}
                    allTasks={data.tasks}
                    sortable={false}
                  />
                ))}
              </div>

              {addingSubtask && (
                <TaskComposer
                  defaultProjectId={task.projectId}
                  defaultSectionId={task.sectionId}
                  parentId={task.id}
                  compact
                  onCancel={() => setAddingSubtask(false)}
                  onCreated={() => setAddingSubtask(false)}
                />
              )}
            </div>

            {/* Comments & File Attachments */}
            <div className="pl-8 pt-4 border-t border-line-subtle space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                Comments ({task.comments.length})
              </div>

              <div className="space-y-3">
                {task.comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2.5 text-sm">
                    <span
                      className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: c.author.avatarColor }}
                    >
                      {c.author.name[0]?.toUpperCase()}
                    </span>
                    <div className="flex-1 rounded-xl bg-surface-sidebar p-3">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold">{c.author.name}</span>
                        <span className="text-content-muted">
                          {format(new Date(c.createdAt), 'MMM d, h:mm a')}
                        </span>
                      </div>
                      {c.content && (
                        <p className="text-xs text-content-primary whitespace-pre-wrap leading-relaxed">
                          {c.content}
                        </p>
                      )}
                      {c.attachments?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {c.attachments.map((att) => (
                            <a
                              key={att.id}
                              href={att.fileUrl}
                              download={att.fileName}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-card px-2.5 py-1 text-xs font-medium text-brand hover:underline"
                            >
                              <Paperclip className="w-3 h-3" />
                              {att.fileName}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* New Comment Form */}
              <form
                onSubmit={handleSubmitComment}
                className="rounded-xl border border-line-strong bg-surface-card p-3 space-y-2"
              >
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment or attach files..."
                  className="w-full bg-transparent text-xs outline-none resize-none"
                />

                {pendingAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {pendingAttachments.map((att, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded bg-surface-hover px-2 py-0.5 text-[11px]"
                      >
                        <Paperclip className="w-3 h-3" />
                        {att.fileName}
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAttachments((p) => p.filter((_, i) => i !== idx))
                          }
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-1.5 rounded-lg hover:bg-surface-hover px-2 py-1 text-xs text-content-secondary cursor-pointer">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Attach</span>
                    <input type="file" multiple onChange={handleFileAttach} className="hidden" />
                  </label>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand text-white px-3 py-1.5 text-xs font-semibold hover:bg-brand-hover"
                  >
                    <Send className="w-3 h-3" /> Comment
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Right Metadata Sidebar */}
          <aside className="w-full md:w-72 border-t md:border-t-0 md:border-l border-line-subtle bg-surface-sidebar p-4 space-y-4 overflow-y-auto text-xs">
            {/* Project & Section */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1">
                Project & Section
              </label>
              <select
                value={task.projectId}
                onChange={(e) =>
                  updateTask.mutate({
                    id: task.id,
                    data: { projectId: e.target.value, sectionId: null },
                  })
                }
                className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 outline-none mb-1.5"
              >
                {data.projects
                  .filter((p) => !p.isArchived)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.icon ? `${p.icon} ` : '#'}
                      {p.name}
                    </option>
                  ))}
              </select>

              {project && project.sections.length > 0 && (
                <select
                  value={task.sectionId || ''}
                  onChange={(e) =>
                    updateTask.mutate({
                      id: task.id,
                      data: { sectionId: e.target.value || null },
                    })
                  }
                  className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 outline-none"
                >
                  <option value="">No section</option>
                  {project.sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      /{s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Scheduled Due Date */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1">
                <Calendar className="w-3.5 h-3.5" /> Due Date
              </label>
              <input
                type="datetime-local"
                value={
                  task.dueDate ? format(new Date(task.dueDate), "yyyy-MM-dd'T'HH:mm") : ''
                }
                onChange={(e) =>
                  updateTask.mutate({
                    id: task.id,
                    data: {
                      dueDate: e.target.value ? new Date(e.target.value).toISOString() : null,
                      hasTime: Boolean(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 outline-none"
              />
            </div>

            {/* Recurrence Rule */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1">
                <Repeat className="w-3.5 h-3.5" /> Recurrence
              </label>
              <input
                type="text"
                value={recurrenceDraft}
                onChange={(e) => setRecurrenceDraft(e.target.value)}
                onBlur={saveRecurrence}
                placeholder="e.g. every day, every! 3 days"
                className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 outline-none"
              />
            </div>

            {/* Duration */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1">
                <Clock className="w-3.5 h-3.5" /> Duration
              </label>
              <select
                value={task.durationMinutes ?? ''}
                onChange={(e) =>
                  updateTask.mutate({
                    id: task.id,
                    data: {
                      durationMinutes: e.target.value ? Number(e.target.value) : null,
                    },
                  })
                }
                className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 outline-none"
              >
                <option value="">None</option>
                <option value="15">15 minutes</option>
                <option value="30">30 minutes</option>
                <option value="45">45 minutes</option>
                <option value="60">1 hour</option>
                <option value="90">1h 30m</option>
                <option value="120">2 hours</option>
              </select>
            </div>

            {/* Separate Hard Deadline */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1">
                <Target className="w-3.5 h-3.5 text-rose-500" /> Deadline
              </label>
              <input
                type="date"
                value={task.deadline ? format(new Date(task.deadline), 'yyyy-MM-dd') : ''}
                onChange={(e) =>
                  updateTask.mutate({
                    id: task.id,
                    data: {
                      deadline: e.target.value
                        ? new Date(e.target.value + 'T00:00:00').toISOString()
                        : null,
                    },
                  })
                }
                className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 outline-none"
              />
            </div>

            {/* Priority */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1">
                <Flag className="w-3.5 h-3.5" /> Priority
              </label>
              <div className="grid grid-cols-4 gap-1">
                {([1, 2, 3, 4] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updateTask.mutate({ id: task.id, data: { priority: p } })}
                    className={`rounded-lg py-1.5 font-bold border transition ${
                      task.priority === p
                        ? 'border-brand bg-brand-soft text-brand'
                        : 'border-line-subtle bg-surface-card hover:bg-surface-hover'
                    }`}
                  >
                    P{p}
                  </button>
                ))}
              </div>
            </div>

            {/* Assignee */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1">
                <UserPlus className="w-3.5 h-3.5" /> Assignee
              </label>
              <select
                value={task.assigneeId || ''}
                onChange={(e) =>
                  updateTask.mutate({
                    id: task.id,
                    data: { assigneeId: e.target.value || null },
                  })
                }
                className="w-full rounded-lg border border-line-strong bg-surface-card px-2.5 py-1.5 outline-none"
              >
                <option value="">Unassigned</option>
                {data.collaborators.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            {/* Labels */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1.5">
                <Tag className="w-3.5 h-3.5" /> Labels
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {data.labels.map((l) => {
                  const active = task.labels.some((tl) => tl.id === l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => toggleLabel(l.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition ${
                        active
                          ? 'border-brand bg-brand-soft text-brand'
                          : 'border-line-strong bg-surface-card text-content-secondary'
                      }`}
                    >
                      @{l.name}
                    </button>
                  );
                })}
              </div>
              <form onSubmit={handleCreateInlineLabel} className="flex gap-1">
                <input
                  type="text"
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  placeholder="+ New @label"
                  className="flex-1 rounded-lg border border-line-strong bg-surface-card px-2 py-1 outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-surface-hover px-2 py-1 font-semibold"
                >
                  Add
                </button>
              </form>
            </div>

            {/* Reminders */}
            <div>
              <label className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-content-muted mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" /> Reminders
                </span>
                <button
                  type="button"
                  onClick={() => handleAddReminder(addMinutes(new Date(), 1).toISOString())}
                  className="text-[10px] text-brand hover:underline font-semibold"
                >
                  + In 1m
                </button>
              </label>
              <div className="space-y-1 mb-1.5">
                {task.reminders?.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded bg-surface-card border border-line-subtle px-2 py-1 text-[11px]"
                  >
                    <span>{format(new Date(r.remindAt), 'MMM d, h:mm a')}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteReminder(r.id)}
                      className="text-content-muted hover:text-red-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1">
                <input
                  type="datetime-local"
                  value={reminderInput}
                  onChange={(e) => setReminderInput(e.target.value)}
                  className="flex-1 rounded-lg border border-line-strong bg-surface-card px-2 py-1 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (reminderInput) {
                      handleAddReminder(new Date(reminderInput).toISOString());
                    }
                  }}
                  className="rounded-lg bg-surface-hover px-2 py-1 font-semibold"
                >
                  Set
                </button>
              </div>
              {!push.isSubscribed && (
                <button
                  type="button"
                  disabled={push.loading}
                  onClick={() => void push.enablePush()}
                  className="mt-2 w-full rounded-lg bg-brand-soft text-brand hover:bg-brand hover:text-white py-1.5 px-2 text-[11px] font-semibold transition"
                >
                  🔔 Enable Phone Push Popups
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
