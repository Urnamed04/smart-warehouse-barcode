import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth-session';

export async function GET() {
  const { user, mode } = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, mode }, { status: 401 });
  }
  return NextResponse.json({ user, mode });
}
