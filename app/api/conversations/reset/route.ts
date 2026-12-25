import { NextResponse, type NextRequest } from 'next/server';
import { resetCurrentConversation } from '@/lib/domain/conversations';
import { searchListingsWithCount } from '@/lib/domain/search';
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
    await resetCurrentConversation(session.sessionId);
    const { listings, totalCount } = await searchListingsWithCount({});

    const res = NextResponse.json({
      conversationId: null,
      preferences: {},
      messages: [],
      listings,
      totalCount,
    });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('POST /api/conversations/reset error:', err);
    return jsonError(
      500,
      'CONVERSATION_RESET_FAILED',
      'Failed to start a new conversation.'
    );
  }
}
