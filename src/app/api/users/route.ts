import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth-session';
import { permissions } from '@/lib/rbac';
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import { localListUsers, localUpdateUser } from '@/lib/local-db';
import { UserRole } from '@/types/warehouse';

export async function GET() {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  if (!permissions.canManageUsers(user.role)) {
    return NextResponse.json(
      {
        error:
          'Akses ditolak: Hanya Admin Perusahaan yang dapat mengakses pengaturan pengguna.',
      },
      { status: 403 }
    );
  }

  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ users: data ?? [] });
  }

  const users = await localListUsers();
  return NextResponse.json({ users });
}

export async function PATCH(req: NextRequest) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan.' },
      { status: 401 }
    );
  }

  if (!permissions.canManageUsers(user.role)) {
    return NextResponse.json(
      {
        error:
          'Akses ditolak: Hanya Admin Perusahaan yang dapat mengubah role atau status pengguna.',
      },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const targetId = String(body?.id ?? '').trim();
    if (!targetId) {
      return NextResponse.json(
        { error: 'ID pengguna wajib diisi.' },
        { status: 400 }
      );
    }

    const updates: { role?: UserRole; is_active?: boolean } = {};
    if (body.role !== undefined) {
      if (
        !['admin', 'kepala_departemen', 'petugas_gudang'].includes(body.role)
      ) {
        return NextResponse.json(
          { error: 'Role tidak valid.' },
          { status: 400 }
        );
      }
      updates.role = body.role as UserRole;
    }
    if (body.is_active !== undefined) {
      if (targetId === user.id && body.is_active === false) {
        return NextResponse.json(
          { error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' },
          { status: 400 }
        );
      }
      updates.is_active = Boolean(body.is_active);
    }

    if (isSupabaseServerConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', targetId)
        .select('*')
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ user: data });
    }

    const updated = await localUpdateUser(targetId, updates);
    return NextResponse.json({ user: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal memperbarui pengguna.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
