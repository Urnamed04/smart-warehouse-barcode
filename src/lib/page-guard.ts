import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-session';
import { canAccessRoute } from '@/lib/rbac';

export async function requireAuthPage(pathname: string) {
  const { user, mode } = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  if (!canAccessRoute(user.role, pathname)) {
    redirect('/dashboard');
  }
  return { user, mode };
}
