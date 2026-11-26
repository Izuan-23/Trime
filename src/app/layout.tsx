import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/ui/Providers';

export const viewport: Viewport = {
  themeColor: '#dc4c3e',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: 'Trime — Organize Your Work & Life',
  description: 'Full-featured task management, projects, Kanban boards, calendars, NLP Quick Add, and Karma.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Trime',
  },
  icons: {
    icon: '/icon-192.png',
    apple: '/icon-192.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="trime-red" suppressHydrationWarning>
      <body className="antialiased selection:bg-brand/20 selection:text-brand">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
