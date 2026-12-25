import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/db/server';
import {
  attachSessionCookie,
  DEMO_SESSION_COOKIE,
  generateOpaqueToken,
  getSessionTtlHours,
  hashSessionToken,
} from './cookie';

export interface ResolvedDemoSession {
  sessionId: string;
  token: string;
  expiresAt: Date;
  isNew: boolean;
}

const TOKEN_REGEX = /^[a-f0-9]{64}$/i;

export async function getActiveSessionFromCookie(): Promise<ResolvedDemoSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  if (!token || !TOKEN_REGEX.test(token)) {
    return null;
  }

  const tokenHash = hashSessionToken(token);
  const db = getSupabaseServerClient();

  const { data, error } = await db
    .from('demo_sessions')
    .select('id, expires_at')
    .eq('token_hash', tokenHash)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  await db
    .from('demo_sessions')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', data.id);

  return {
    sessionId: data.id,
    token,
    expiresAt: new Date(data.expires_at),
    isNew: false,
  };
}

export async function getOrCreateDemoSession(): Promise<ResolvedDemoSession> {
  const existing = await getActiveSessionFromCookie();
  if (existing) {
    return existing;
  }

  const token = generateOpaqueToken();
  const tokenHash = hashSessionToken(token);
  const ttlHours = getSessionTtlHours();
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000);
  const db = getSupabaseServerClient();

  const { data, error } = await db
    .from('demo_sessions')
    .insert({
      token_hash: tokenHash,
      expires_at: expiresAt.toISOString(),
    })
    .select('id, expires_at')
    .single();

  if (error || !data) {
    throw new Error(`Failed to initialize anonymous demo session: ${error?.message}`);
  }

  return {
    sessionId: data.id,
    token,
    expiresAt: new Date(data.expires_at),
    isNew: true,
  };
}

export function applySessionCookieIfNew(
  response: NextResponse,
  session: ResolvedDemoSession
): void {
  if (session.isNew) {
    attachSessionCookie(response, session.token, session.expiresAt);
  }
}
