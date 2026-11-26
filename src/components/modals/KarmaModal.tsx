'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  X,
  Trophy,
  Flame,
  Palmtree,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';
import { useUpdateUserSettings } from '@/hooks/useWorkspace';

interface KarmaResponse {
  karmaPoints: number;
  level: {
    name: string;
    minPoints: number;
    nextPoints: number | null;
    color: string;
    badge: string;
    progressPercent: number;
  };
  dailyGoal: number;
  weeklyGoal: number;
  todayDone: number;
  weekDone: number;
  currentDailyStreak: number;
  bestDailyStreak: number;
  currentWeeklyStreak: number;
  bestWeeklyStreak: number;
  vacationMode: boolean;
  last7Days: Array<{
    dateKey: string;
    label: string;
    tasksDone: number;
    points: number;
    goalMet: boolean;
  }>;
  last4Weeks: Array<{
    weekLabel: string;
    tasksDone: number;
    points: number;
    goalMet: boolean;
  }>;
}

export function KarmaModal() {
  const { karmaModalOpen, setKarmaModalOpen } = useUIStore();
  const updateSettings = useUpdateUserSettings();

  const { data } = useQuery<KarmaResponse>({
    queryKey: ['karma'],
    enabled: karmaModalOpen,
    queryFn: async () => {
      const res = await fetch('/api/karma');
      if (!res.ok) throw new Error('Failed to load Karma');
      return res.json();
    },
  });

  if (!karmaModalOpen) return null;

  const maxDaily = Math.max(
    data?.dailyGoal ?? 5,
    ...(data?.last7Days.map((d) => d.tasksDone) ?? [5]),
    1
  );
  const maxWeekly = Math.max(
    data?.weeklyGoal ?? 25,
    ...(data?.last4Weeks.map((w) => w.tasksDone) ?? [25]),
    1
  );

  return (
    <div
      onClick={() => setKarmaModalOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl border border-line-strong bg-surface-elevated shadow-modal flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h2 className="text-base font-bold">Trime Karma & Productivity</h2>
          </div>
          <button
            type="button"
            onClick={() => setKarmaModalOpen(false)}
            className="p-1.5 rounded-lg hover:bg-surface-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!data ? (
          <div className="p-12 text-center text-sm text-content-muted">Loading Karma stats...</div>
        ) : (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-sm">
            {/* Karma Level Card */}
            <div className="rounded-2xl border border-line-strong bg-surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{data.level.badge}</span>
                  <div>
                    <div className="font-bold text-base">{data.level.name}</div>
                    <div className="text-xs text-content-secondary">
                      {data.karmaPoints.toLocaleString()} Karma points
                      {data.level.nextPoints
                        ? ` · ${(data.level.nextPoints - data.karmaPoints).toLocaleString()} pts to next level`
                        : ' · Top rank achieved!'}
                    </div>
                  </div>
                </div>
                <div className="pt-2">
                  <div className="w-full h-2 rounded-full bg-surface-hover overflow-hidden">
                    <div
                      className="h-full transition-all rounded-full"
                      style={{
                        width: `${data.level.progressPercent}%`,
                        backgroundColor: data.level.color,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Vacation Mode Switch */}
              <button
                type="button"
                onClick={() => updateSettings.mutate({ vacationMode: !data.vacationMode })}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition shrink-0 ${
                  data.vacationMode
                    ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-line-strong bg-surface-sidebar hover:bg-surface-hover text-content-primary'
                }`}
              >
                <Palmtree className="w-4 h-4 text-emerald-500" />
                <div className="text-left">
                  <div>Vacation Mode: {data.vacationMode ? 'ON' : 'OFF'}</div>
                  <div className="text-[10px] font-normal opacity-80">
                    Protects streaks while away
                  </div>
                </div>
              </button>
            </div>

            {/* Goals & Streaks Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-line-subtle bg-surface-card p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-content-muted mb-1">
                  <Target className="w-3.5 h-3.5 text-brand" /> Daily Goal
                </div>
                <div className="text-xl font-bold">
                  {data.todayDone}
                  <span className="text-sm font-normal text-content-muted">
                    /{data.dailyGoal}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1 text-[11px] text-content-secondary">
                  <span>Target:</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={data.dailyGoal}
                    onChange={(e) =>
                      updateSettings.mutate({ dailyGoal: Math.max(1, Number(e.target.value)) })
                    }
                    className="w-12 rounded border border-line-strong bg-surface-base px-1.5 py-0.5 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-line-subtle bg-surface-card p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-content-muted mb-1">
                  <TrendingUp className="w-3.5 h-3.5 text-[#246fe0]" /> Weekly Goal
                </div>
                <div className="text-xl font-bold">
                  {data.weekDone}
                  <span className="text-sm font-normal text-content-muted">
                    /{data.weeklyGoal}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1 text-[11px] text-content-secondary">
                  <span>Target:</span>
                  <input
                    type="number"
                    min={1}
                    max={250}
                    value={data.weeklyGoal}
                    onChange={(e) =>
                      updateSettings.mutate({ weeklyGoal: Math.max(1, Number(e.target.value)) })
                    }
                    className="w-14 rounded border border-line-strong bg-surface-base px-1.5 py-0.5 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-line-subtle bg-surface-card p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-content-muted mb-1">
                  <Flame className="w-3.5 h-3.5 text-orange-500" /> Daily Streak
                </div>
                <div className="text-xl font-bold">{data.currentDailyStreak} days</div>
                <div className="mt-2 text-[11px] text-content-muted">
                  Best: {data.bestDailyStreak} days
                </div>
              </div>

              <div className="rounded-xl border border-line-subtle bg-surface-card p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-content-muted mb-1">
                  <Trophy className="w-3.5 h-3.5 text-purple-500" /> Weekly Streak
                </div>
                <div className="text-xl font-bold">{data.currentWeeklyStreak} wks</div>
                <div className="mt-2 text-[11px] text-content-muted">
                  Best: {data.bestWeeklyStreak} wks
                </div>
              </div>
            </div>

            {/* 7-Day & 4-Week Productivity Charts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Last 7 Days Bar Chart */}
              <div className="rounded-2xl border border-line-subtle bg-surface-card p-4">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                    Last 7 Days
                  </span>
                  <span className="text-[11px] text-content-muted">
                    Goal: {data.dailyGoal}/day
                  </span>
                </div>
                <div className="relative h-36 flex items-end justify-between gap-2 pt-4">
                  {data.last7Days.map((d) => {
                    const pct = Math.max(6, Math.round((d.tasksDone / maxDaily) * 100));
                    return (
                      <div
                        key={d.dateKey}
                        className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <span className="text-[10px] font-semibold text-content-secondary">
                          {d.tasksDone}
                        </span>
                        <div className="w-full bg-surface-hover rounded-t-md flex-1 flex items-end overflow-hidden">
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-md transition-all ${
                              d.goalMet ? 'bg-[#299438]' : 'bg-brand/75'
                            }`}
                          />
                        </div>
                        <span className="text-[10px] text-content-muted">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Last 4 Weeks Bar Chart */}
              <div className="rounded-2xl border border-line-subtle bg-surface-card p-4">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                    Last 4 Weeks
                  </span>
                  <span className="text-[11px] text-content-muted">
                    Goal: {data.weeklyGoal}/wk
                  </span>
                </div>
                <div className="relative h-36 flex items-end justify-between gap-4 pt-4">
                  {data.last4Weeks.map((w) => {
                    const pct = Math.max(6, Math.round((w.tasksDone / maxWeekly) * 100));
                    return (
                      <div
                        key={w.weekLabel}
                        className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <span className="text-[10px] font-semibold text-content-secondary">
                          {w.tasksDone}
                        </span>
                        <div className="w-full bg-surface-hover rounded-t-md flex-1 flex items-end overflow-hidden">
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-md transition-all ${
                              w.goalMet ? 'bg-[#246fe0]' : 'bg-purple-500/75'
                            }`}
                          />
                        </div>
                        <span className="text-[10px] text-content-muted">{w.weekLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
