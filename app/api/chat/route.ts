import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { extractPreferencesWithAi } from '@/lib/ai/provider';
import { buildDeterministicAssistantReply } from '@/lib/ai/schemas';
import {
  getCurrentConversation,
  saveConversationTurn,
} from '@/lib/domain/conversations';
import { mergePreferences, type Preferences } from '@/lib/domain/preferences';
import { searchListingsWithCount } from '@/lib/domain/search';
import { jsonError, requireSameOrigin } from '@/lib/http/api';
import { checkRateLimit, getClientRateKey } from '@/lib/http/rate-limit';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(600),
});

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const limit = checkRateLimit(getClientRateKey(request, 'chat'), 20, 60_000);
  if (!limit.allowed) {
    const res = jsonError(
      429,
      'RATE_LIMITED',
      'Too many chat requests. Please wait a moment before trying again.'
    );
    res.headers.set('Retry-After', String(limit.retryAfterSec));
    return res;
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        400,
        'INVALID_CHAT_INPUT',
        parsed.error.issues[0]?.message ?? 'Invalid chat message.'
      );
    }

    const session = await getOrCreateDemoSession();
    const current = await getCurrentConversation(session.sessionId);

    const aiResult = await extractPreferencesWithAi({
      userMessage: parsed.data.message,
      currentPreferences: current.preferences,
    });

    if (!aiResult.ok) {
      const res = NextResponse.json(
        {
          error: {
            code: 'AI_PROVIDER_UNAVAILABLE',
            message:
              'AI assistant is currently unavailable. You can continue using the manual filters and booking controls.',
            provider: aiResult.provider,
          },
          preferences: current.preferences,
        },
        { status: 503 }
      );
      applySessionCookieIfNew(res, session);
      return res;
    }

    const { extraction, normalizedUpdates, provider, latencyMs } = aiResult;

    let nextPreferences: Preferences;
    if (extraction.intent === 'reset') {
      nextPreferences = {};
    } else if (
      extraction.intent === 'clarify' ||
      extraction.intent === 'unsupported'
    ) {
      nextPreferences = current.preferences;
    } else {
      nextPreferences = mergePreferences(
        current.preferences,
        normalizedUpdates,
        extraction.clearFields
      );
    }

    const { listings, totalCount } = await searchListingsWithCount(
      nextPreferences
    );
    const assistantReply = buildDeterministicAssistantReply({
      intent: extraction.intent,
      preferences: nextPreferences,
      listings,
      clarification: extraction.clarification,
    });

    const conversationId = await saveConversationTurn({
      sessionId: session.sessionId,
      conversationId: current.conversationId,
      userContent: parsed.data.message,
      assistantContent: assistantReply,
      preferences: nextPreferences,
      metadata: {
        intent: extraction.intent,
        provider,
        latencyMs,
        matchedIds: listings.map((l) => l.id),
      },
    });

    const res = NextResponse.json({
      conversationId,
      reply: assistantReply,
      intent: extraction.intent,
      preferences: nextPreferences,
      listings,
      totalCount,
      provider,
      latencyMs,
    });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('POST /api/chat error:', err);
    return jsonError(500, 'CHAT_FAILED', 'Failed to process chat turn.');
  }
}
