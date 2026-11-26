'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'trime-pwa-install-dismissed';

export function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .catch(() => {
          // Ignore registration errors in unsupported environments
        });
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setDismissed(true);
      return;
    }

    const wasDismissed = localStorage.getItem(DISMISS_KEY) === '1';
    setDismissed(wasDismissed);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    if (isIos && isSafari && !wasDismissed) {
      setShowIosHint(true);
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  function handleDismiss() {
    localStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
    setShowIosHint(false);
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  }

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 right-4 md:left-auto md:right-5 md:w-96 z-50 rounded-2xl border border-line-strong bg-surface-elevated shadow-modal p-3.5 flex items-center gap-3">
      <img
        src="/icons/icon-192.png"
        alt="Trime"
        className="w-10 h-10 rounded-xl shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold text-content-primary truncate">Install Trime App</div>
        {deferredPrompt ? (
          <p className="text-xs text-content-secondary">
            Add to your home screen for full-screen mobile access.
          </p>
        ) : (
          <p className="text-xs text-content-secondary flex items-center gap-1 flex-wrap">
            Tap <Share className="w-3.5 h-3.5 inline text-brand" /> <strong>Share</strong> then{' '}
            <strong>Add to Home Screen</strong>.
          </p>
        )}
      </div>

      {deferredPrompt && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold px-3 py-2 transition"
        >
          <Download className="w-3.5 h-3.5" />
          Install
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install banner"
        className="shrink-0 p-1.5 rounded-lg text-content-muted hover:text-content-primary hover:bg-surface-hover transition"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
