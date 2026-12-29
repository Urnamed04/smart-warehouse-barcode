import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth-session';
import { permissions } from '@/lib/rbac';
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import { localUpdateItem } from '@/lib/local-db';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  if (!permissions.canManageItems(user.role)) {
    return NextResponse.json(
      { error: 'Akses ditolak: Hanya Admin Perusahaan yang dapat mengubah barang.' },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const body = await req.json();

    const updates: Record<string, unknown> = {};
    if (body.barcode !== undefined) updates.barcode = String(body.barcode).trim();
    if (body.kode_barang !== undefined)
      updates.kode_barang = String(body.kode_barang).trim();
    if (body.nama_barang !== undefined)
      updates.nama_barang = String(body.nama_barang).trim();
    if (body.kategori !== undefined)
      updates.kategori = String(body.kategori).trim();
    if (body.deskripsi !== undefined)
      updates.deskripsi = String(body.deskripsi).trim();
    if (body.satuan !== undefined) updates.satuan = String(body.satuan).trim();
    if (body.lokasi_rak !== undefined)
      updates.lokasi_rak = String(body.lokasi_rak).trim();
    if (body.status_aktif !== undefined)
      updates.status_aktif = Boolean(body.status_aktif);
    if (body.stok_minimum !== undefined) {
      const min = Number(body.stok_minimum);
      if (!Number.isInteger(min) || min < 0) {
        return NextResponse.json(
          { error: 'Stok minimum harus bilangan bulat >= 0.' },
          { status: 400 }
        );
      }
      updates.stok_minimum = min;
    }

    if (isSupabaseServerConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from('master_barang')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        const status = error.code === '23505' ? 409 : 400;
        return NextResponse.json(
          {
            error:
              error.code === '23505'
                ? 'Barcode atau kode barang sudah digunakan.'
                : error.message,
          },
          { status }
        );
      }
      return NextResponse.json({ item: data });
    }

    const updated = await localUpdateItem(id, updates);
    return NextResponse.json({ item: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal memperbarui barang.';
    const status = message.includes('sudah digunakan') ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
