import { NextResponse, type NextRequest } from 'next/server';
import {
  normalizeAmenity,
  normalizeArea,
  PreferencesSchema,
  type SupportedAmenity,
} from '@/lib/domain/preferences';
import { searchListingsWithCount, type SortOption } from '@/lib/domain/search';
import { jsonError } from '@/lib/http/api';

const VALID_SORTS = new Set<SortOption>([
  'recommended',
  'price_asc',
  'price_desc',
  'nearest_station',
  'largest_area',
]);

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawArea = sp.get('area');
    const area = rawArea ? normalizeArea(rawArea) : undefined;
    if (rawArea && !area) {
      return NextResponse.json({ listings: [], count: 0 });
    }

    const bhkParam = sp.get('bhk');
    const bhk = bhkParam ? Number(bhkParam) : undefined;

    const minParam = sp.get('budgetMinInr');
    const budgetMinInr = minParam ? Number(minParam) : undefined;

    const maxParam = sp.get('budgetMaxInr');
    const budgetMaxInr = maxParam ? Number(maxParam) : undefined;

    const propertyType = sp.get('propertyType') || undefined;
    const nearStation = sp.get('nearStation') === 'true' ? true : undefined;
    const maxDistParam = sp.get('maxStationDistanceM');
    const maxStationDistanceM = maxDistParam ? Number(maxDistParam) : undefined;

    const reqAmenitiesParam = sp.getAll('amenity');
    const requiredAmenities = reqAmenitiesParam
      .map(normalizeAmenity)
      .filter((a): a is SupportedAmenity => a !== null);

    const parsed = PreferencesSchema.safeParse({
      area,
      bhk,
      budgetMinInr,
      budgetMaxInr,
      propertyType,
      requiredAmenities: requiredAmenities.length > 0 ? requiredAmenities : undefined,
      nearStation,
      maxStationDistanceM,
    });

    if (!parsed.success) {
      return jsonError(
        400,
        'INVALID_FILTERS',
        parsed.error.issues[0]?.message ?? 'Invalid filter parameters.'
      );
    }

    const rawSort = sp.get('sortBy') as SortOption | null;
    const sortBy: SortOption = rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'recommended';
    const offset = Number(sp.get('offset') ?? '0') || 0;
    const limit = Number(sp.get('limit') ?? '30') || 30;

    const { listings, totalCount } = await searchListingsWithCount(parsed.data, {
      sortBy,
      offset,
      limit,
    });
    return NextResponse.json({ listings, count: totalCount });
  } catch (err) {
    console.error('GET /api/listings error:', err);
    return jsonError(500, 'LISTINGS_FETCH_FAILED', 'Failed to query listings.');
  }
}
