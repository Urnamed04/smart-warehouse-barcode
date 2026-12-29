import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth-session';
import { permissions } from '@/lib/rbac';
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import {
  localListTransactions,
  localProcessTransaction,
} from '@/lib/local-db';
import { TransactionType } from '@/types/warehouse';

export async function GET() {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from('transaksi_stok')
      .select(
        `
        *,
        master_barang (
          nama_barang,
          kode_barang,
          satuan
        )
      `
      )
      .order('created_at', { ascending: false });

    // Petugas gudang hanya melihat transaksi miliknya (selaras dengan RLS)
    if (user.role === 'petugas_gudang') {
      query = query.eq('dilakukan_oleh', user.id);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const mapped = (data ?? []).map((row) => {
      const barang = row.master_barang as {
        nama_barang?: string;
        kode_barang?: string;
        satuan?: string;
      } | null;
      return {
        ...row,
        nama_barang: barang?.nama_barang ?? '-',
        kode_barang: barang?.kode_barang ?? '-',
        satuan: barang?.satuan ?? 'pcs',
      };
    });

    return NextResponse.json({ transactions: mapped });
  }

  const transactions = await localListTransactions(user);
  return NextResponse.json({ transactions });
}

export async function POST(req: NextRequest) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  if (!permissions.canDoStockTransaction(user.role)) {
    return NextResponse.json(
      {
        error:
          'Akses ditolak: Role Kepala Departemen tidak diizinkan mencatat transaksi stok.',
      },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const barcode = String(body?.barcode ?? '').trim();
    const tipe_transaksi = String(body?.tipe_transaksi ?? '').trim() as TransactionType;
    const jumlah = Number(body?.jumlah);
    const tujuan_atau_sumber = String(body?.tujuan_atau_sumber ?? '').trim();
    const catatan = String(body?.catatan ?? '').trim();

    if (!barcode) {
      return NextResponse.json(
        { error: 'Barcode wajib diisi atau di-scan.' },
        { status: 400 }
      );
    }
    if (tipe_transaksi !== 'masuk' && tipe_transaksi !== 'keluar') {
      return NextResponse.json(
        { error: 'Tipe transaksi harus masuk atau keluar.' },
        { status: 400 }
      );
    }
    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return NextResponse.json(
        { error: 'Jumlah transaksi harus bilangan bulat lebih besar dari 0.' },
        { status: 400 }
      );
    }
    if (!tujuan_atau_sumber) {
      return NextResponse.json(
        {
          error:
            tipe_transaksi === 'masuk'
              ? 'Sumber barang wajib diisi.'
              : 'Tujuan barang wajib diisi.',
        },
        { status: 400 }
      );
    }

    if (isSupabaseServerConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.rpc('process_stock_transaction', {
        p_barcode: barcode,
        p_tipe_transaksi: tipe_transaksi,
        p_jumlah: jumlah,
        p_tujuan_atau_sumber: tujuan_atau_sumber,
        p_catatan: catatan,
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ result: data }, { status: 201 });
    }

    const result = await localProcessTransaction({
      barcode,
      tipe_transaksi,
      jumlah,
      tujuan_atau_sumber,
      catatan,
      user,
    });

    return NextResponse.json({ result }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal memproses transaksi stok.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
