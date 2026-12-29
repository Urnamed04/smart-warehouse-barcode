import { requireAuthPage } from '@/lib/page-guard';
import PenggunaClient from '@/components/PenggunaClient';

export default async function PenggunaPage() {
  const { user, mode } = await requireAuthPage('/pengguna');
  return <PenggunaClient user={user} mode={mode} />;
}
