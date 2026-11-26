'use client';

import React, { useEffect, useState } from 'react';
import { SessionProvider, useSession } from 'next-auth/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PwaRegistrar } from '@/components/pwa/PwaRegistrar';

function ThemeSynchronizer({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();

  useEffect(() => {
    const savedLocal = typeof window !== 'undefined' ? localStorage.getItem('trime-theme') : null;
    const theme = savedLocal || session?.user?.theme || 'trime-red';
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-mode', 'dark');
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.removeAttribute('data-mode');
      document.documentElement.classList.remove('dark');
    }
  }, [session?.user?.theme]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeSynchronizer>
          {children}
          <PwaRegistrar />
        </ThemeSynchronizer>
      </QueryClientProvider>
    </SessionProvider>
  );
}
