'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUIStore } from '@/store/useUIStore';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const pushToast = useUIStore((s) => s.pushToast);

  const [isSupported, setIsSupported] = useState(false);
  const [isIosNeedsHomeScreen, setIsIosNeedsHomeScreen] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const refreshState = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isIos && !isStandalone) {
      setIsIosNeedsHomeScreen(true);
    }

    const supported =
      'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setIsSupported(supported);
    if (!supported) return;

    setPermission(Notification.permission);

    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        setIsSubscribed(true);
        // Ensure server DB has this device's subscription
        const subJson = existing.toJSON();
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(subJson),
        }).catch(() => {});
      } else {
        setIsSubscribed(false);
      }
    } catch {
      setIsSubscribed(false);
    }
  }, []);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  const enablePush = useCallback(async () => {
    if (!isSupported) {
      pushToast({
        message: isIosNeedsHomeScreen
          ? 'On iPhone, tap Share → Add to Home Screen first, then open Trime from your Home Screen.'
          : 'Push notifications are not supported in this browser.',
      });
      return false;
    }

    setLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        pushToast({
          message: 'Notification permission was blocked. Allow notifications in browser settings.',
        });
        return false;
      }

      const keyRes = await fetch('/api/push/subscribe');
      const keyData = await keyRes.json();
      const publicKey = keyData.publicKey || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        pushToast({ message: 'Push public key is not configured on the server.' });
        return false;
      }

      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!saveRes.ok) {
        throw new Error('Failed to save device subscription');
      }

      setIsSubscribed(true);
      pushToast({ message: '🔔 Phone notifications enabled! (100% free Web Push)' });
      return true;
    } catch (err) {
      console.error('Enable push error:', err);
      pushToast({ message: 'Could not enable push notifications. Make sure you are on HTTPS.' });
      return false;
    } finally {
      setLoading(false);
    }
  }, [isSupported, isIosNeedsHomeScreen, pushToast]);

  const disablePush = useCallback(async () => {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const endpoint = sub?.endpoint || '';
      if (sub) {
        await sub.unsubscribe();
      }
      await fetch('/api/push/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      setIsSubscribed(false);
      pushToast({ message: 'Phone notifications paused on this device.' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  const sendTestPush = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ message: data.error || 'Enable phone notifications first.' });
        return;
      }
      pushToast({
        message: `Test push sent to ${data.sent} device${data.sent === 1 ? '' : 's'}!`,
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  return {
    isSupported,
    isIosNeedsHomeScreen,
    permission,
    isSubscribed,
    loading,
    enablePush,
    disablePush,
    sendTestPush,
  };
}
