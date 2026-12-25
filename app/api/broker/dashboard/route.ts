import { NextResponse } from 'next/server';
import { getBrokerDashboardData } from '@/lib/domain/metrics';
import { jsonError } from '@/lib/http/api';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

export async function GET() {
  try {
    const session = await getOrCreateDemoSession();
    const data = await getBrokerDashboardData(session.sessionId);

    const res = NextResponse.json(data);
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('GET /api/broker/dashboard error:', err);
    return jsonError(
      500,
      'BROKER_DASHBOARD_FAILED',
      'Failed to load broker dashboard.'
    );
  }
}
