import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth-session';
import { permissions } from '@/lib/rbac';
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import {
  localCreateItem,
  localFindItemByBarcode,
  localListItems,
} from '@/lib/local-db';

export async function GET(req: NextRequest) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  const barcode = req.nextUrl.searchParams.get('barcode');

  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (barcode) {
      const { data, error } = await supabase
        .from('master_barang')
        .select('*')
        .eq('barcode', barcode.trim())
        .maybeSingle();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ item: data });
    }

    const { data, error } = await supabase
      .from('master_barang')
      .select('*')
      .order('nama_barang', { ascending: true });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ items: data ?? [] });
  }

  if (barcode) {
    const item = await localFindItemByBarcode(barcode);
    return NextResponse.json({ item });
  }

  const items = await localListItems();
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  if (!permissions.canManageItems(user.role)) {
    return NextResponse.json(
      { error: 'Akses ditolak: Hanya Admin Perusahaan yang dapat menambah barang.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    // Mendukung bulk import CSV
    if (Array.isArray(body?.bulk)) {
      const results = { inserted: 0, errors: [] as string[] };
      for (let i = 0; i < body.bulk.length; i++) {
        const row = body.bulk[i];
        try {
          await insertSingleItem(row);
          results.inserted++;
        } catch (err) {
          results.errors.push(
            `Baris ${i + 1} (${row?.barcode || '-'}): ${
              err instanceof Error ? err.message : 'Gagal'
            }`
          );
        }
      }
      return NextResponse.json(results, { status: 201 });
    }

    const created = await insertSingleItem(body);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menyimpan data barang.';
    const status = message.includes('sudah digunakan') ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

async function insertSingleItem(raw: Record<string, unknown>) {
  const barcode = String(raw?.barcode ?? '').trim();
  const kode_barang = String(raw?.kode_barang ?? '').trim();
  const nama_barang = String(raw?.nama_barang ?? '').trim();
  const kategori = String(raw?.kategori ?? '').trim();
  const deskripsi = String(raw?.deskripsi ?? '').trim();
  const satuan = String(raw?.satuan ?? 'pcs').trim() || 'pcs';
  const stok_saat_ini = Number(raw?.stok_saat_ini ?? 0);
  const stok_minimum = Number(raw?.stok_minimum ?? 5);
  const lokasi_rak = String(raw?.lokasi_rak ?? '').trim();
  const status_aktif =
    raw?.status_aktif === undefined ? true : Boolean(raw.status_aktif);

  if (!barcode || !kode_barang || !nama_barang || !kategori) {
    throw new Error(
      'Barcode, kode barang, nama barang, dan kategori wajib diisi.'
    );
  }
  if (!Number.isInteger(stok_saat_ini) || stok_saat_ini < 0) {
    throw new Error('Stok awal harus bilangan bulat >= 0.');
  }
  if (!Number.isInteger(stok_minimum) || stok_minimum < 0) {
    throw new Error('Stok minimum harus bilangan bulat >= 0.');
  }

  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from('master_barang')
      .select('id')
      .eq('barcode', barcode)
      .maybeSingle();

    if (existing) {
      throw new Error(`Barcode "${barcode}" sudah digunakan oleh barang lain.`);
    }

    const { data, error } = await supabase
      .from('master_barang')
      .insert({
        barcode,
        kode_barang,
        nama_barang,
        kategori,
        deskripsi,
        satuan,
        stok_saat_ini,
        stok_minimum,
        lokasi_rak,
        status_aktif,
        is_demo: false,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error(`Barcode atau kode barang sudah digunakan.`);
      }
      throw new Error(error.message);
    }
    return data;
  }

  return localCreateItem({
    barcode,
    kode_barang,
    nama_barang,
    kategori,
    deskripsi,
    satuan,
    stok_saat_ini,
    stok_minimum,
    lokasi_rak,
    status_aktif,
  });
}
