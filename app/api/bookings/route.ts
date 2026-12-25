import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  BookingDomainError,
  createVisitBooking,
  getBookingsForSession,
} from '@/lib/domain/bookings';
import { getCurrentConversation } from '@/lib/domain/conversations';
import { jsonError, requireSameOrigin } from '@/lib/http/api';
import { checkRateLimit, getClientRateKey } from '@/lib/http/rate-limit';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

const CreateBookingBodySchema = z.object({
  listingId: z.string().uuid(),
  slotId: z.string().uuid(),
  conversationId: z.string().uuid().nullable().optional(),
  buyerLabel: z
    .string()
    .trim()
    .max(80, 'Buyer label must be 80 characters or fewer.')
    .optional(),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, 'Idempotency key is required.')
    .max(128),
});

export async function GET() {
  try {
    const session = await getOrCreateDemoSession();
    const bookings = await getBookingsForSession(session.sessionId);

    const res = NextResponse.json({ bookings });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('GET /api/bookings error:', err);
    return jsonError(500, 'BOOKINGS_FETCH_FAILED', 'Failed to load bookings.');
  }
}

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const limit = checkRateLimit(getClientRateKey(request, 'bookings'), 15, 60_000);
  if (!limit.allowed) {
    const res = jsonError(
      429,
      'RATE_LIMITED',
      'Too many booking requests. Please wait a moment before trying again.'
    );
    res.headers.set('Retry-After', String(limit.retryAfterSec));
    return res;
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = CreateBookingBodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        400,
        'INVALID_BOOKING_PAYLOAD',
        parsed.error.issues[0]?.message ?? 'Invalid booking request.'
      );
    }

    const session = await getOrCreateDemoSession();
    const currentConv = await getCurrentConversation(session.sessionId);

    const booking = await createVisitBooking({
      sessionId: session.sessionId,
      listingId: parsed.data.listingId,
      slotId: parsed.data.slotId,
      conversationId: parsed.data.conversationId ?? currentConv.conversationId,
      buyerLabel: parsed.data.buyerLabel || 'Demo Buyer',
      preferenceSnapshot: currentConv.preferences,
      idempotencyKey: parsed.data.idempotencyKey,
    });

    const res = NextResponse.json(
      { booking },
      { status: booking.idempotent_replay ? 200 : 201 }
    );
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    if (err instanceof BookingDomainError) {
      return jsonError(err.statusCode, err.code, err.message);
    }
    console.error('POST /api/bookings error:', err);
    return jsonError(500, 'BOOKING_CREATE_FAILED', 'Failed to create booking.');
  }
}
