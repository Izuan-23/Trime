'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Sparkles, ArrowRight, Loader2, Users } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('alex@trime.app');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent, overrideEmail?: string, overridePassword?: string) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await signIn('credentials', {
      email: overrideEmail ?? email,
      password: overridePassword ?? password,
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError('Invalid email or password. Try one of the pre-seeded accounts below.');
      return;
    }
    router.push('/today');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface-base text-content-primary">
      {/* Left Form Column */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20 xl:px-28 max-w-2xl mx-auto w-full">
        <div className="flex items-center gap-2.5 mb-10">
          <div className="w-9 h-9 rounded-xl bg-[#dc4c3e] flex items-center justify-center text-white shadow-sm">
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-[#dc4c3e]">Trime</span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight mb-2">Log in to Trime</h1>
        <p className="text-sm text-content-secondary mb-8">
          Capture tasks at the speed of thought with natural language, boards, calendars, and Karma.
        </p>

        {error && (
          <div className="mb-5 rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-content-secondary mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-line-strong bg-surface-card px-3.5 py-2.5 text-sm outline-none focus:border-[#dc4c3e] focus:ring-2 focus:ring-[#dc4c3e]/20 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-content-secondary mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-line-strong bg-surface-card px-3.5 py-2.5 text-sm outline-none focus:border-[#dc4c3e] focus:ring-2 focus:ring-[#dc4c3e]/20 transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#dc4c3e] hover:bg-[#c3392c] text-white font-semibold py-2.5 px-4 text-sm transition shadow-sm disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Log in
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        {/* Quick Demo Switcher for Multi-User Testing */}
        <div className="mt-8 pt-6 border-t border-line-subtle">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-content-muted mb-3">
            <Users className="w-3.5 h-3.5" />
            Instant Demo Workspace Accounts
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                setEmail('alex@trime.app');
                setPassword('password123');
                handleSubmit(e, 'alex@trime.app', 'password123');
              }}
              className="flex items-center gap-2.5 rounded-lg border border-line-strong bg-surface-sidebar hover:bg-surface-hover px-3 py-2 text-left transition"
            >
              <span className="w-7 h-7 rounded-full bg-[#dc4c3e] text-white text-xs font-bold flex items-center justify-center shrink-0">
                AR
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">Alex Rivera</div>
                <div className="text-[11px] text-content-muted truncate">alex@trime.app</div>
              </div>
            </button>

            <button
              type="button"
              onClick={(e) => {
                setEmail('maya@trime.app');
                setPassword('password123');
                handleSubmit(e, 'maya@trime.app', 'password123');
              }}
              className="flex items-center gap-2.5 rounded-lg border border-line-strong bg-surface-sidebar hover:bg-surface-hover px-3 py-2 text-left transition"
            >
              <span className="w-7 h-7 rounded-full bg-[#4073ff] text-white text-xs font-bold flex items-center justify-center shrink-0">
                MC
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">Maya Chen</div>
                <div className="text-[11px] text-content-muted truncate">maya@trime.app</div>
              </div>
            </button>
          </div>
        </div>

        <p className="mt-8 text-sm text-content-secondary">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="font-semibold text-[#dc4c3e] hover:underline">
            Sign up for free
          </Link>
        </p>
      </div>

      {/* Right Feature Showcase Column */}
      <div className="hidden lg:flex flex-1 bg-[#fcfaf8] dark:bg-[#242424] border-l border-line-subtle items-center justify-center p-16">
        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#dc4c3e]/10 text-[#dc4c3e] px-3 py-1 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Smart Natural Language Input
          </div>
          <h2 className="text-2xl font-bold leading-snug">
            Clarity from chaos—across every project, board, and calendar.
          </h2>
          <div className="rounded-xl border border-line-strong bg-surface-card p-5 shadow-popover space-y-3">
            <div className="text-sm font-medium leading-relaxed">
              Ship Q4 design review{' '}
              <span className="rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-xs font-semibold">
                tomorrow at 2pm
              </span>{' '}
              <span className="rounded bg-purple-500/15 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 text-xs font-semibold">
                every 2 weeks
              </span>{' '}
              <span className="rounded bg-red-500/15 text-red-600 dark:text-red-300 px-1.5 py-0.5 text-xs font-semibold">
                p1
              </span>{' '}
              <span className="rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 text-xs font-semibold">
                #Sprint
              </span>{' '}
              <span className="rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 text-xs font-semibold">
                +Maya
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-line-subtle text-xs text-content-muted">
              <span>Press Q anywhere to Quick Add</span>
              <span className="font-semibold text-[#dc4c3e]">Add task ↵</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
