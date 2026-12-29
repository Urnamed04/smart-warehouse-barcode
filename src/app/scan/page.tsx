import { requireAuthPage } from '@/lib/page-guard';
import ScanClient from '@/components/ScanClient';

export default async function ScanPage() {
  const { user, mode } = await requireAuthPage('/scan');
  return <ScanClient user={user} mode={mode} />;
}
