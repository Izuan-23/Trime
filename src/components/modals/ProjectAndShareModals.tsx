'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { X, Users, Trash2, Sparkles, LayoutGrid, List, Calendar } from 'lucide-react';
import { useWorkspace, WORKSPACE_QUERY_KEY } from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';

const PROJECT_COLORS = [
  '#dc4c3e',
  '#eb8909',
  '#eab308',
  '#299438',
  '#158fad',
  '#246fe0',
  '#4073ff',
  '#884dff',
  '#af38eb',
  '#808080',
];

const QUICK_EMOJIS = ['', '🚀', '⚡', '🏡', '🎨', '💼', '📚', '🎯', '🌱', '🐛'];

export function ProjectAndShareModals() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data } = useWorkspace();

  const {
    projectModal,
    closeProjectModal,
    shareProjectId,
    setShareProjectId,
    templatesModalOpen,
    setTemplatesModalOpen,
    pushToast,
  } = useUIStore();

  const [name, setName] = useState('');
  const [color, setColor] = useState('#246fe0');
  const [icon, setIcon] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [defaultLayout, setDefaultLayout] = useState<'list' | 'board' | 'calendar'>('list');

  const [shareEmail, setShareEmail] = useState('');
  const [shareError, setShareError] = useState('');

  useEffect(() => {
    if (projectModal.open) {
      if (projectModal.editProject) {
        setName(projectModal.editProject.name);
        setColor(projectModal.editProject.color);
        setIcon(projectModal.editProject.icon || '');
        setParentId(projectModal.editProject.parentId || '');
        setIsFavorite(projectModal.editProject.isFavorite);
      } else {
        setName('');
        setColor('#246fe0');
        setIcon('');
        setParentId(projectModal.parentId || '');
        setIsFavorite(false);
        setDefaultLayout('list');
      }
    }
  }, [projectModal]);

  if (!data) return null;

  const candidateParents = data.projects.filter(
    (p) => !p.isInbox && !p.isArchived && p.id !== projectModal.editProject?.id
  );

  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    if (projectModal.editProject) {
      await fetch(`/api/projects/${projectModal.editProject.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          color,
          icon: icon || null,
          parentId: parentId || null,
          isFavorite,
        }),
      });
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
      closeProjectModal();
      pushToast({ message: `Updated #${name}` });
    } else {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          color,
          icon: icon || null,
          parentId: parentId || null,
          isFavorite,
          defaultLayout,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
        closeProjectModal();
        router.push(`/projects/${created.id}`);
        pushToast({ message: `Created #${created.name}` });
      }
    }
  }

  const sharedProject = shareProjectId
    ? data.projects.find((p) => p.id === shareProjectId)
    : null;

  async function handleShareInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!sharedProject || !shareEmail.trim()) return;
    setShareError('');

    const res = await fetch(`/api/projects/${sharedProject.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: shareEmail.trim() }),
    });
    const resData = await res.json();
    if (!res.ok) {
      setShareError(resData.error || 'Could not invite collaborator.');
      return;
    }
    setShareEmail('');
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    pushToast({ message: `Shared #${sharedProject.name} with ${resData.user.name}` });
  }

  async function handleRemoveMember(projectId: string, userId: string) {
    await fetch(`/api/projects/${projectId}/members?userId=${userId}`, {
      method: 'DELETE',
    });
    qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
  }

  async function handleApplyTemplate(templateId: string, tplName: string) {
    const res = await fetch('/api/projects/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'apply_template', templateId, projectName: tplName }),
    });
    if (res.ok) {
      const created = await res.json();
      qc.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
      setTemplatesModalOpen(false);
      router.push(`/projects/${created.id}`);
      pushToast({ message: `Created project from "${tplName}"` });
    }
  }

  return (
    <>
      {/* Create / Edit Project Modal */}
      {projectModal.open && (
        <div
          onClick={closeProjectModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-line-strong bg-surface-elevated shadow-modal overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-line-subtle">
              <h2 className="text-base font-bold">
                {projectModal.editProject ? 'Edit project' : 'Add project'}
              </h2>
              <button onClick={closeProjectModal} className="p-1 rounded hover:bg-surface-hover">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-content-secondary mb-1">Name</label>
                <input
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Q4 Product Roadmap"
                  className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-content-secondary mb-1.5">Color</label>
                <div className="flex flex-wrap gap-2">
                  {PROJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full transition ${
                        color === c ? 'ring-2 ring-offset-2 ring-brand scale-110' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-content-secondary mb-1.5">
                  Emoji Icon (Optional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em || 'none'}
                      type="button"
                      onClick={() => setIcon(em)}
                      className={`px-2.5 py-1 rounded-lg border text-xs ${
                        icon === em
                          ? 'border-brand bg-brand-soft font-semibold'
                          : 'border-line-subtle hover:bg-surface-hover'
                      }`}
                    >
                      {em || 'Dot'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-content-secondary mb-1">
                  Parent Project (Nested Sub-project)
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm outline-none"
                >
                  <option value="">No parent (Top-level)</option>
                  {candidateParents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.icon ? `${p.icon} ` : '#'}
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {!projectModal.editProject && (
                <div>
                  <label className="block text-xs font-semibold text-content-secondary mb-1.5">
                    Default View
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'list', label: 'List', icon: List },
                      { id: 'board', label: 'Board', icon: LayoutGrid },
                      { id: 'calendar', label: 'Calendar', icon: Calendar },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDefaultLayout(opt.id as 'list' | 'board' | 'calendar')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium ${
                            defaultLayout === opt.id
                              ? 'border-brand bg-brand-soft text-brand'
                              : 'border-line-strong hover:bg-surface-hover'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                  className="rounded accent-[#dc4c3e]"
                />
                Add to Favorites
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-line-subtle">
                <button
                  type="button"
                  onClick={closeProjectModal}
                  className="rounded-lg px-3.5 py-2 text-xs font-semibold bg-surface-hover"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg px-4 py-2 text-xs font-semibold bg-brand text-white hover:bg-brand-hover"
                >
                  {projectModal.editProject ? 'Save changes' : 'Add project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share Project Modal */}
      {sharedProject && (
        <div
          onClick={() => setShareProjectId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-line-strong bg-surface-elevated shadow-modal overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-line-subtle">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-brand" />
                Share &ldquo;{sharedProject.name}&rdquo;
              </h2>
              <button
                onClick={() => setShareProjectId(null)}
                className="p-1 rounded hover:bg-surface-hover"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <form onSubmit={handleShareInvite} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  placeholder="Collaborator email (e.g. maya@trime.app)"
                  className="flex-1 rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-xs outline-none focus:border-brand"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-brand text-white px-3.5 py-2 text-xs font-semibold hover:bg-brand-hover"
                >
                  Invite
                </button>
              </form>

              {shareError && <p className="text-xs text-red-600">{shareError}</p>}

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-content-muted">
                  Project Members ({sharedProject.members.length})
                </div>
                {sharedProject.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg bg-surface-sidebar px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center"
                        style={{ backgroundColor: m.user.avatarColor }}
                      >
                        {m.user.name[0]?.toUpperCase()}
                      </span>
                      <div>
                        <div className="text-xs font-semibold">{m.user.name}</div>
                        <div className="text-[11px] text-content-muted">{m.user.email}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] uppercase font-semibold text-content-muted">
                        {m.role}
                      </span>
                      {m.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(sharedProject.id, m.userId)}
                          className="p-1 rounded hover:bg-surface-hover text-red-500"
                          title="Remove member"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Project Templates Gallery Modal */}
      {templatesModalOpen && (
        <div
          onClick={() => setTemplatesModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-line-strong bg-surface-elevated shadow-modal overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-line-subtle">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-brand" />
                <h2 className="text-base font-bold">Project Templates</h2>
              </div>
              <button
                onClick={() => setTemplatesModalOpen(false)}
                className="p-1 rounded hover:bg-surface-hover"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[70vh] overflow-y-auto">
              {data.templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-xl border border-line-strong bg-surface-card p-4 hover:border-brand/60 transition"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-2xl">{tpl.icon}</span>
                      <span className="rounded-full bg-surface-hover px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-content-secondary">
                        {tpl.category}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold mb-1">{tpl.name}</h3>
                    <p className="text-xs text-content-secondary leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyTemplate(tpl.id, tpl.name)}
                    className="mt-4 w-full rounded-lg bg-brand text-white py-2 text-xs font-semibold hover:bg-brand-hover transition"
                  >
                    Use template
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
