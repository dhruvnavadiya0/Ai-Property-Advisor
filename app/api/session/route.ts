import { NextResponse, type NextRequest } from 'next/server';
import { jsonError, requireSameOrigin } from '@/lib/http/api';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  try {
    const session = await getOrCreateDemoSession();
    const res = NextResponse.json({
      sessionId: session.sessionId,
      expiresAt: session.expiresAt.toISOString(),
      isNew: session.isNew,
    });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('POST /api/session error:', err);
    return jsonError(500, 'SESSION_INIT_FAILED', 'Unable to initialize demo session.');
  }
}
