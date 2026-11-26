import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AppShellClient } from '@/components/layout/AppShellClient';

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  return <AppShellClient>{children}</AppShellClient>;
}
