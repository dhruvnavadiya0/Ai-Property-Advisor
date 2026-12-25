import { NextResponse, type NextRequest } from 'next/server';
import { getListingById } from '@/lib/domain/search';
import { jsonError, UuidSchema } from '@/lib/http/api';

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

    return NextResponse.json({ listing });
  } catch (err) {
    console.error('GET /api/listings/[id] error:', err);
    return jsonError(500, 'LISTING_FETCH_FAILED', 'Failed to load listing.');
  }
}
