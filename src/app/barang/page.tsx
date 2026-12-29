import { requireAuthPage } from '@/lib/page-guard';
import BarangClient from '@/components/BarangClient';

export default async function BarangPage({
  searchParams,
}: {
  searchParams: Promise<{ addBarcode?: string }>;
}) {
  const { user, mode } = await requireAuthPage('/barang');
  const params = await searchParams;
  return (
    <BarangClient
      user={user}
      mode={mode}
      addBarcode={params.addBarcode ?? ''}
    />
  );
}
