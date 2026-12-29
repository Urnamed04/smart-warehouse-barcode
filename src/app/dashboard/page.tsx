import { requireAuthPage } from '@/lib/page-guard';
import DashboardClient from '@/components/DashboardClient';

export default async function DashboardPage() {
  const { user, mode } = await requireAuthPage('/dashboard');
  return <DashboardClient user={user} mode={mode} />;
}
