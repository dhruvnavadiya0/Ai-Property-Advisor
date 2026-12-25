import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  BookingDomainError,
  updateBrokerBookingStatus,
} from '@/lib/domain/bookings';
import { jsonError, requireSameOrigin, UuidSchema } from '@/lib/http/api';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

const PatchStatusSchema = z.object({
  status: z.enum(['completed', 'cancelled']),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  try {
    const { id } = await context.params;
    if (!UuidSchema.safeParse(id).success) {
      return jsonError(400, 'INVALID_BOOKING_ID', 'Booking ID must be a valid UUID.');
    }

    const body = await request.json().catch(() => null);
    const parsed = PatchStatusSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        400,
        'INVALID_STATUS',
        'Status must be either completed or cancelled.'
      );
    }

    const session = await getOrCreateDemoSession();
    const booking = await updateBrokerBookingStatus({
      sessionId: session.sessionId,
      bookingId: id,
      nextStatus: parsed.data.status,
    });

    const res = NextResponse.json({ booking });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    if (err instanceof BookingDomainError) {
      return jsonError(err.statusCode, err.code, err.message);
    }
    console.error('PATCH /api/broker/bookings/[id] error:', err);
    return jsonError(500, 'BOOKING_UPDATE_FAILED', 'Failed to update booking.');
  }
}
