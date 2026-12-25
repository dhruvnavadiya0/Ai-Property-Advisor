import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';

export const DEMO_SESSION_COOKIE = 'hm_demo_session';

export function getSessionTtlHours(): number {
  const raw = Number(process.env.DEMO_SESSION_TTL_HOURS ?? '24');
  if (!Number.isFinite(raw) || raw < 1 || raw > 168) {
    return 24;
  }
  return Math.floor(raw);
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date
): void {
  response.cookies.set({
    name: DEMO_SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export function assertSameOrigin(request: NextRequest): boolean {
  const rawHost =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const host = rawHost?.split(',')[0]?.trim();
  if (!host) return false;

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      const refererHost = new URL(referer).host;
      return refererHost === host;
    } catch {
      return false;
    }
  }

  // Non-browser API clients without Origin/Referer are allowed only in dev/test;
  // browsers always send Origin on same-origin POST/PUT/PATCH/DELETE.
  return process.env.NODE_ENV !== 'production';
}
