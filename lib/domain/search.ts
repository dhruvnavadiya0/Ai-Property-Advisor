import type { ListingRow } from '@/lib/db/database.types';
import { getSupabaseServerClient } from '@/lib/db/server';
import {
  inrToPaise,
  NEAR_STATION_THRESHOLD_M,
  type Preferences,
} from './preferences';

export type SortOption =
  | 'recommended'
  | 'price_asc'
  | 'price_desc'
  | 'nearest_station'
  | 'largest_area';

export interface RankedListing extends ListingRow {
  matchScore: number;
  nearStationMatch: boolean;
  matchedPreferredAmenities: string[];
}

export interface SearchListingsResult {
  listings: RankedListing[];
  totalCount: number;
}

export async function searchListingsWithCount(
  preferences: Preferences,
  options: { limit?: number; offset?: number; sortBy?: SortOption } = {}
): Promise<SearchListingsResult> {
  const db = getSupabaseServerClient();
  const offset = Math.max(0, options.offset ?? 0);
  const limit = Math.min(100, Math.max(1, options.limit ?? 30));
  const sortBy = options.sortBy ?? 'recommended';

  const buildFilteredQuery = () => {
    let query = db
      .from('listings')
      .select('*', { count: 'exact' })
      .eq('available', true);

    if (preferences.area) {
      query = query.eq('area', preferences.area);
    }
    if (preferences.bhk != null) {
      query = query.eq('bhk', preferences.bhk);
    }
    if (preferences.propertyType) {
      query = query.eq('property_type', preferences.propertyType);
    }
    if (preferences.budgetMinInr != null) {
      query = query.gte('price_paise', inrToPaise(preferences.budgetMinInr));
    }
    if (preferences.budgetMaxInr != null) {
      query = query.lte('price_paise', inrToPaise(preferences.budgetMaxInr));
    }
    if (preferences.requiredAmenities && preferences.requiredAmenities.length > 0) {
      query = query.contains('amenities', preferences.requiredAmenities);
    }
    if (preferences.maxStationDistanceM != null) {
      query = query
        .not('distance_to_station_m', 'is', null)
        .lte('distance_to_station_m', preferences.maxStationDistanceM);
    }
    return query;
  };

  const hasSoftScoring =
    Boolean(preferences.nearStation) ||
    (preferences.preferredAmenities?.length ?? 0) > 0;

  // Fast SQL path: sort and paginate directly in PostgreSQL (fetches only `limit` rows)
  if (!hasSoftScoring) {
    let q = buildFilteredQuery();
    if (sortBy === 'price_desc') {
      q = q.order('price_paise', { ascending: false });
    } else if (sortBy === 'nearest_station') {
      q = q.order('distance_to_station_m', {
        ascending: true,
        nullsFirst: false,
      });
    } else if (sortBy === 'largest_area') {
      q = q.order('carpet_sqft', { ascending: false });
    } else {
      q = q.order('price_paise', { ascending: true });
    }
    q = q.order('title', { ascending: true }).order('id', { ascending: true });

    const { data, count, error } = await q.range(offset, offset + limit - 1);
    if (error) {
      throw new Error(`Listing search failed: ${error.message}`);
    }

    const rows = (data ?? []) as ListingRow[];
    const listings: RankedListing[] = rows.map((row) => ({
      ...row,
      matchScore: 0,
      nearStationMatch:
        row.distance_to_station_m !== null &&
        row.distance_to_station_m <= NEAR_STATION_THRESHOLD_M,
      matchedPreferredAmenities: [],
    }));

    return {
      listings,
      totalCount: count ?? rows.length,
    };
  }

  // Soft-scoring path (nearStation or preferredAmenities): score & rank matching rows
  const page1 = await buildFilteredQuery()
    .order('id', { ascending: true })
    .range(0, 999);
  if (page1.error) {
    throw new Error(`Listing search failed: ${page1.error.message}`);
  }

  let rows = (page1.data ?? []) as ListingRow[];
  const totalCount = page1.count ?? rows.length;

  if (totalCount > 1000 && rows.length === 1000) {
    const page2 = await buildFilteredQuery()
      .order('id', { ascending: true })
      .range(1000, 1999);
    if (!page2.error && page2.data) {
      rows = rows.concat(page2.data as ListingRow[]);
    }
  }

  const preferredAmenities = preferences.preferredAmenities ?? [];

  const ranked: RankedListing[] = rows.map((row) => {
    let score = 0;
    const nearStationMatch =
      row.distance_to_station_m !== null &&
      row.distance_to_station_m <= NEAR_STATION_THRESHOLD_M;

    if (preferences.nearStation && nearStationMatch) {
      score += 100;
    }

    const matchedPreferredAmenities = preferredAmenities.filter((a) =>
      row.amenities.includes(a)
    );
    score += matchedPreferredAmenities.length * 25;

    return {
      ...row,
      matchScore: score,
      nearStationMatch,
      matchedPreferredAmenities,
    };
  });

  ranked.sort((a, b) => {
    if (sortBy === 'price_asc') {
      if (a.price_paise !== b.price_paise) return a.price_paise - b.price_paise;
    } else if (sortBy === 'price_desc') {
      if (b.price_paise !== a.price_paise) return b.price_paise - a.price_paise;
    } else if (sortBy === 'nearest_station') {
      const distA = a.distance_to_station_m ?? Number.MAX_SAFE_INTEGER;
      const distB = b.distance_to_station_m ?? Number.MAX_SAFE_INTEGER;
      if (distA !== distB) return distA - distB;
    } else if (sortBy === 'largest_area') {
      if (b.carpet_sqft !== a.carpet_sqft) return b.carpet_sqft - a.carpet_sqft;
    } else {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      if (preferences.nearStation) {
        const distA = a.distance_to_station_m ?? Number.MAX_SAFE_INTEGER;
        const distB = b.distance_to_station_m ?? Number.MAX_SAFE_INTEGER;
        if (distA !== distB) return distA - distB;
      }
      if (a.price_paise !== b.price_paise) return a.price_paise - b.price_paise;
    }
    const titleCmp = a.title.localeCompare(b.title);
    if (titleCmp !== 0) return titleCmp;
    return a.id.localeCompare(b.id);
  });

  return {
    listings: ranked.slice(offset, offset + limit),
    totalCount,
  };
}

export async function searchListings(
  preferences: Preferences,
  options: { limit?: number; offset?: number; sortBy?: SortOption } = {}
): Promise<RankedListing[]> {
  const { listings } = await searchListingsWithCount(preferences, options);
  return listings;
}

export async function getListingById(id: string): Promise<ListingRow | null> {
  const db = getSupabaseServerClient();
  const { data, error } = await db
    .from('listings')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load listing: ${error.message}`);
  }
  return (data as ListingRow | null) ?? null;
}

export interface RegionStat {
  area: string;
  total: number;
  available: number;
  avgPricePaise: number;
}

export interface InventoryOverview {
  items: ListingRow[];
  totalCount: number;
  availableCount: number;
  regionStats: RegionStat[];
}

const INVENTORY_REGIONS = [
  'Mumbai',
  'Navi Mumbai',
  'Thane',
  'Mulund',
  'Dombivli',
] as const;

export async function getInventoryOverview(perRegionLimit = 25): Promise<InventoryOverview> {
  const db = getSupabaseServerClient();

  const [regionResults, statsPage1] = await Promise.all([
    Promise.all(
      INVENTORY_REGIONS.map((area) =>
        db
          .from('listings')
          .select('*')
          .eq('area', area)
          .order('price_paise', { ascending: true })
          .limit(perRegionLimit)
      )
    ),
    db
      .from('listings')
      .select('area, available, price_paise', { count: 'exact' })
      .order('id', { ascending: true })
      .range(0, 999),
  ]);

  const failedRegion = regionResults.find((r) => r.error);
  if (failedRegion?.error) {
    throw new Error(`Failed to load inventory: ${failedRegion.error.message}`);
  }
  if (statsPage1.error) {
    throw new Error(`Failed to load inventory stats: ${statsPage1.error.message}`);
  }

  const items = regionResults.flatMap((r) => (r.data ?? []) as ListingRow[]);

  let statRows = (statsPage1.data ?? []) as Array<{
    area: string;
    available: boolean;
    price_paise: number;
  }>;
  const totalCount = statsPage1.count ?? statRows.length;

  if (totalCount > 1000 && statRows.length === 1000) {
    const statsPage2 = await db
      .from('listings')
      .select('area, available, price_paise')
      .order('id', { ascending: true })
      .range(1000, 1999);
    if (!statsPage2.error && statsPage2.data) {
      statRows = statRows.concat(
        statsPage2.data as Array<{
          area: string;
          available: boolean;
          price_paise: number;
        }>
      );
    }
  }

  const byArea = new Map<
    string,
    { total: number; available: number; sumPrice: number }
  >();
  let availableCount = 0;

  for (const r of statRows) {
    if (r.available) availableCount += 1;
    const entry = byArea.get(r.area) ?? { total: 0, available: 0, sumPrice: 0 };
    entry.total += 1;
    if (r.available) entry.available += 1;
    entry.sumPrice += r.price_paise;
    byArea.set(r.area, entry);
  }

  const regionStats: RegionStat[] = Array.from(byArea.entries())
    .map(([area, v]) => ({
      area,
      total: v.total,
      available: v.available,
      avgPricePaise: v.total > 0 ? Math.round(v.sumPrice / v.total) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    items,
    totalCount,
    availableCount,
    regionStats,
  };
}
