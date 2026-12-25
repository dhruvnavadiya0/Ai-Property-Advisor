import { NextResponse, type NextRequest } from 'next/server';
import { getAvailableSlotsForListing } from '@/lib/domain/bookings';
import { getListingById } from '@/lib/domain/search';
import { jsonError, UuidSchema } from '@/lib/http/api';
import {
  applySessionCookieIfNew,
  getOrCreateDemoSession,
} from '@/lib/session/session';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!UuidSchema.safeParse(id).success) {
      return jsonError(400, 'INVALID_LISTING_ID', 'Listing ID must be a valid UUID.');
    }

    const listing = await getListingById(id);
    if (!listing) {
      return jsonError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    }

    const session = await getOrCreateDemoSession();
    const slots = listing.available
      ? await getAvailableSlotsForListing(id, session.sessionId)
      : [];

    const res = NextResponse.json({ slots, listingAvailable: listing.available });
    applySessionCookieIfNew(res, session);
    return res;
  } catch (err) {
    console.error('GET /api/listings/[id]/slots error:', err);
    return jsonError(500, 'SLOTS_FETCH_FAILED', 'Failed to load visit slots.');
  }
}
