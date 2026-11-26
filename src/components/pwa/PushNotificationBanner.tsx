'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, X, Share } from 'lucide-react';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const DISMISS_PUSH_BANNER_KEY = 'trime-push-banner-dismissed';

export function PushNotificationBanner() {
  const {
    isSupported,
    isIosNeedsHomeScreen,
    permission,
    isSubscribed,
    loading,
    enablePush,
  } = usePushNotifications();

  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setDismissed(localStorage.getItem(DISMISS_PUSH_BANNER_KEY) === '1');
  }, []);

  if (dismissed || isSubscribed || permission === 'denied') return null;
  if (!isSupported && !isIosNeedsHomeScreen) return null;

  return (
    <div className="bg-brand-soft/90 border-b border-brand/20 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <BellRing className="w-4 h-4 text-brand shrink-0" />
        {isIosNeedsHomeScreen ? (
          <span className="text-content-primary">
            To get phone popup alerts on iPhone, tap <Share className="w-3 h-3 inline text-brand" />{' '}
            <strong>Share → Add to Home Screen</strong>, then open Trime from your Home Screen.
          </span>
        ) : (
          <span className="text-content-primary">
            <strong>Get reminder popups on your phone</strong> — even when Trime is closed (100% free).
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        {!isIosNeedsHomeScreen && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void enablePush()}
            className="rounded-lg bg-brand hover:bg-brand-hover text-white font-semibold px-3 py-1.5 transition disabled:opacity-50"
          >
            {loading ? 'Enabling...' : 'Enable Notifications'}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(DISMISS_PUSH_BANNER_KEY, '1');
            setDismissed(true);
          }}
          aria-label="Dismiss notification prompt"
          className="p-1 rounded-lg text-content-muted hover:text-content-primary hover:bg-surface-hover"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
