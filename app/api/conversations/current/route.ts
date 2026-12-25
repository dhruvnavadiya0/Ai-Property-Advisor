import { NextResponse } from 'next/server';
import { getCurrentConversation } from '@/lib/domain/conversations';
import { searchListings } from '@/lib/domain/search';
import { jsonError } from '@/lib/http/api';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

export async function GET() {
  try {
    const session = await getOrCreateDemoSession();
    const state = await getCurrentConversation(session.sessionId);
    const listings = await searchListings(state.preferences);

    const res = NextResponse.json({
      conversationId: state.conversationId,
      preferences: state.preferences,
      messages: state.messages,
      listings,
    });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('GET /api/conversations/current error:', err);
    return jsonError(
      500,
      'CONVERSATION_FETCH_FAILED',
      'Failed to load current session state.'
    );
  }
}
