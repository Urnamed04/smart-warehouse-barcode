import { NextRequest, NextResponse } from 'next/server';
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import { localAuthenticate } from '@/lib/local-db';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth-session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email ?? '').trim();
    const password = String(body?.password ?? '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    if (isSupabaseServerConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user) {
        return NextResponse.json(
          { error: 'Email atau password salah.' },
          { status: 401 }
        );
      }

      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (profileErr || !profile) {
        await supabase.auth.signOut();
        return NextResponse.json(
          { error: 'Profil pengguna tidak ditemukan di sistem.' },
          { status: 403 }
        );
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();
        return NextResponse.json(
          { error: 'Akun Anda berstatus nonaktif. Hubungi Admin Perusahaan.' },
          { status: 403 }
        );
      }

      return NextResponse.json({ user: profile, mode: 'supabase' });
    }

    // Local Demo Mode
    const user = await localAuthenticate(email, password);
    if (!user) {
      return NextResponse.json(
        { error: 'Email atau password salah.' },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: 'Akun Anda berstatus nonaktif. Hubungi Admin Perusahaan.' },
        { status: 403 }
      );
    }

    const token = signSessionToken(user.id);
    const res = NextResponse.json({ user, mode: 'local_demo' });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses login.' },
      { status: 500 }
    );
  }
}
