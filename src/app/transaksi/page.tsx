import { requireAuthPage } from '@/lib/page-guard';
import TransaksiClient from '@/components/TransaksiClient';

export default async function TransaksiPage() {
  const { user, mode } = await requireAuthPage('/transaksi');
  return <TransaksiClient user={user} mode={mode} />;
}
