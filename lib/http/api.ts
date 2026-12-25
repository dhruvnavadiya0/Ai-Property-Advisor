import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin } from '@/lib/session/cookie';

export const UuidSchema = z.string().uuid();

export function jsonError(
  status: number,
  code: string,
  message: string
): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function requireSameOrigin(request: NextRequest): NextResponse | null {
  if (!assertSameOrigin(request)) {
    return jsonError(403, 'FORBIDDEN_ORIGIN', 'Cross-origin mutation rejected.');
  }
  return null;
}
