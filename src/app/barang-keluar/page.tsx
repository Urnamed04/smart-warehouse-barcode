import { requireAuthPage } from '@/lib/page-guard';
import BarangKeluarClient from '@/components/BarangKeluarClient';

export default async function BarangKeluarPage({
  searchParams,
}: {
  searchParams: Promise<{ barcode?: string }>;
}) {
  const { user, mode } = await requireAuthPage('/barang-keluar');
  const params = await searchParams;
  return (
    <BarangKeluarClient
      user={user}
      mode={mode}
      initialBarcode={params.barcode ?? ''}
    />
  );
}
