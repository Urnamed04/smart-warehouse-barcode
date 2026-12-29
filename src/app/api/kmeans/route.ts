import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth-session';
import { permissions } from '@/lib/rbac';
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import { localListItems, localListTransactions } from '@/lib/local-db';
import { runKMeansAnalysis } from '@/lib/kmeans';
import { MasterBarang, TransaksiStok } from '@/types/warehouse';

export async function GET(req: NextRequest) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  if (!permissions.canViewKMeans(user.role)) {
    return NextResponse.json(
      {
        error:
          'Akses ditolak: Hanya Admin Perusahaan dan Kepala Departemen yang dapat mengakses analisis K-Means.',
      },
      { status: 403 }
    );
  }

  const periodParam = Number(req.nextUrl.searchParams.get('period') || 30);
  const periodDays = [30, 60, 90].includes(periodParam) ? periodParam : 30;

  let items: MasterBarang[] = [];
  let transactions: TransaksiStok[] = [];

  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const cutoff = new Date(
      Date.now() - periodDays * 24 * 60 * 60 * 1000
    ).toISOString();

    const [itemsRes, txRes] = await Promise.all([
      supabase.from('master_barang').select('*'),
      supabase
        .from('transaksi_stok')
        .select('*')
        .eq('tipe_transaksi', 'keluar')
        .gte('created_at', cutoff),
    ]);

    if (itemsRes.error) {
      return NextResponse.json(
        { error: itemsRes.error.message },
        { status: 500 }
      );
    }
    if (txRes.error) {
      return NextResponse.json({ error: txRes.error.message }, { status: 500 });
    }

    items = (itemsRes.data ?? []) as MasterBarang[];
    transactions = (txRes.data ?? []) as TransaksiStok[];
  } else {
    [items, transactions] = await Promise.all([
      localListItems(),
      localListTransactions(user),
    ]);
  }

  const analysis = runKMeansAnalysis(items, transactions, periodDays);
  return NextResponse.json({ analysis });
}
