import { requireAuthPage } from '@/lib/page-guard';
import BarangMasukClient from '@/components/BarangMasukClient';

export default async function BarangMasukPage({
  searchParams,
}: {
  searchParams: Promise<{ barcode?: string }>;
}) {
  const { user, mode } = await requireAuthPage('/barang-masuk');
  const params = await searchParams;
  return (
    <BarangMasukClient
      user={user}
      mode={mode}
      initialBarcode={params.barcode ?? ''}
    />
  );
}
