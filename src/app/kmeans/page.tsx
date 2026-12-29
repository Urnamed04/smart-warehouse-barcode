import { requireAuthPage } from '@/lib/page-guard';
import KMeansClient from '@/components/KMeansClient';

export default async function KMeansPage() {
  const { user, mode } = await requireAuthPage('/kmeans');
  return <KMeansClient user={user} mode={mode} />;
}
