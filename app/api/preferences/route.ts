import { NextResponse, type NextRequest } from 'next/server';
import { upsertConversationPreferences } from '@/lib/domain/conversations';
import { PreferencesSchema } from '@/lib/domain/preferences';
import { searchListingsWithCount } from '@/lib/domain/search';
import { jsonError, requireSameOrigin } from '@/lib/http/api';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

export async function PUT(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  try {
    const body = await request.json().catch(() => null);
    const parsed = PreferencesSchema.safeParse(body?.preferences ?? body ?? {});
    if (!parsed.success) {
      return jsonError(
        400,
        'INVALID_PREFERENCES',
        parsed.error.issues[0]?.message ?? 'Invalid preference values.'
      );
    }

    const session = await getOrCreateDemoSession();
    const saved = await upsertConversationPreferences(
      session.sessionId,
      parsed.data
    );
    const { listings, totalCount } = await searchListingsWithCount(
      saved.preferences
    );

    const res = NextResponse.json({
      conversationId: saved.conversationId,
      preferences: saved.preferences,
      listings,
      totalCount,
    });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('PUT /api/preferences error:', err);
    return jsonError(500, 'PREFERENCES_UPDATE_FAILED', 'Failed to save filters.');
  }
}
