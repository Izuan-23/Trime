'use client';

import React from 'react';
import { addDays, startOfDay } from 'date-fns';
import {
  Calendar,
  Flag,
  FolderInput,
  CheckCircle2,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace, useBulkTaskMutation } from '@/hooks/useWorkspace';
import { useUIStore } from '@/store/useUIStore';

export function BulkActionBar() {
  const { data } = useWorkspace();
  const bulkMutate = useBulkTaskMutation();
  const { selectedTaskIds, clearSelectedTasks } = useUIStore();

  if (selectedTaskIds.length === 0 || !data) return null;

  const today = startOfDay(new Date());

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center gap-2 rounded-2xl bg-[#202020] text-white px-4 py-2.5 shadow-modal border border-white/15 text-xs">
      <span className="font-bold text-[#ff7066] pr-2 border-r border-white/15">
        {selectedTaskIds.length} selected
      </span>

      {/* Bulk Schedule */}
      <button
        type="button"
        onClick={() =>
          bulkMutate.mutate({
            action: 'reschedule',
            ids: selectedTaskIds,
            dueDate: today.toISOString(),
          })
        }
        className="inline-flex items-center gap-1 rounded-lg hover:bg-white/10 px-2.5 py-1.5 font-medium transition"
      >
        <Calendar className="w-3.5 h-3.5 text-emerald-400" />
        Today
      </button>

      <button
        type="button"
        onClick={() =>
          bulkMutate.mutate({
            action: 'reschedule',
            ids: selectedTaskIds,
            dueDate: addDays(today, 1).toISOString(),
          })
        }
        className="inline-flex items-center gap-1 rounded-lg hover:bg-white/10 px-2.5 py-1.5 font-medium transition"
      >
        Tomorrow
      </button>

      {/* Bulk Priority */}
      <div className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1">
        <Flag className="w-3.5 h-3.5 text-amber-400" />
        <select
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) {
              bulkMutate.mutate({
                action: 'priority',
                ids: selectedTaskIds,
                priority: Number(e.target.value),
              });
            }
          }}
          className="bg-transparent text-xs outline-none cursor-pointer"
        >
          <option value="" disabled className="text-black">
            Priority
          </option>
          <option value="1" className="text-black">P1</option>
          <option value="2" className="text-black">P2</option>
          <option value="3" className="text-black">P3</option>
          <option value="4" className="text-black">P4</option>
        </select>
      </div>

      {/* Bulk Move Project */}
      <div className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1">
        <FolderInput className="w-3.5 h-3.5 text-sky-400" />
        <select
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) {
              bulkMutate.mutate({
                action: 'move',
                ids: selectedTaskIds,
                projectId: e.target.value,
              });
            }
          }}
          className="bg-transparent text-xs outline-none max-w-[110px] cursor-pointer"
        >
          <option value="" disabled className="text-black">
            Move to...
          </option>
          {data.projects
            .filter((p) => !p.isArchived)
            .map((p) => (
              <option key={p.id} value={p.id} className="text-black">
                {p.name}
              </option>
            ))}
        </select>
      </div>

      {/* Bulk Complete */}
      <button
        type="button"
        onClick={() =>
          bulkMutate.mutate({
            action: 'complete',
            ids: selectedTaskIds,
          })
        }
        className="inline-flex items-center gap-1 rounded-lg hover:bg-white/10 px-2.5 py-1.5 text-emerald-400 font-medium transition"
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        Complete
      </button>

      {/* Bulk Delete */}
      <button
        type="button"
        onClick={() =>
          bulkMutate.mutate({
            action: 'delete',
            ids: selectedTaskIds,
          })
        }
        className="inline-flex items-center gap-1 rounded-lg hover:bg-white/10 px-2.5 py-1.5 text-red-400 font-medium transition"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Delete
      </button>

      <button
        type="button"
        onClick={clearSelectedTasks}
        className="p-1 rounded hover:bg-white/10 text-neutral-400 hover:text-white"
        title="Clear selection"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
