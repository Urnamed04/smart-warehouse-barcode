import crypto from 'crypto';
import { cookies } from 'next/headers';
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import { localGetUserById } from '@/lib/local-db';
import { UserProfile } from '@/types/warehouse';

export const SESSION_COOKIE_NAME = 'swb_local_session';

function getSessionSecret(): string {
  return (
    process.env.LOCAL_SESSION_SECRET ||
    'smart-warehouse-barcode-dev-session-secret-2026'
  );
}

export function signSessionToken(userId: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 hari
  const payload = `${userId}.${exp}`;
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!userId || !Number.isFinite(exp) || Date.now() > exp) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${userId}.${expStr}`)
    .digest('hex');

  const sigBuf = Buffer.from(sig, 'hex');
  const expBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  return userId;
}

export async function getCurrentUser(): Promise<{
  user: UserProfile | null;
  mode: 'supabase' | 'local_demo';
}> {
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return { user: null, mode: 'supabase' };
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .single();

    if (!profile || !profile.is_active) {
      return { user: null, mode: 'supabase' };
    }

    return { user: profile as UserProfile, mode: 'supabase' };
  }

  // Local Demo Mode
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return { user: null, mode: 'local_demo' };

  const userId = verifySessionToken(token);
  if (!userId) return { user: null, mode: 'local_demo' };

  const user = await localGetUserById(userId);
  if (!user || !user.is_active) {
    return { user: null, mode: 'local_demo' };
  }

  return { user, mode: 'local_demo' };
}
