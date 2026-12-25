import { NextResponse, type NextRequest } from 'next/server';
import { getSupabaseServerClient } from '@/lib/db/server';
import { normalizeArea } from '@/lib/domain/preferences';
import { jsonError } from '@/lib/http/api';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawArea = sp.get('area');
    const area =
      rawArea && rawArea !== 'all' ? normalizeArea(rawArea) : undefined;

    if (rawArea && rawArea !== 'all' && !area) {
      return NextResponse.json({ items: [], totalCount: 0, page: 1, pageSize: 25 });
    }

    const page = Math.max(1, Number(sp.get('page') ?? '1') || 1);
    const pageSize = Math.min(50, Math.max(10, Number(sp.get('limit') ?? '25') || 25));
    const offset = (page - 1) * pageSize;

    const db = getSupabaseServerClient();
    let query = db
      .from('listings')
      .select('*', { count: 'exact' })
      .order('area', { ascending: true })
      .order('price_paise', { ascending: true })
      .order('id', { ascending: true });

    if (area) {
      query = query.eq('area', area);
    }

    const { data, count, error } = await query.range(offset, offset + pageSize - 1);
    if (error) {
      throw new Error(`Inventory query failed: ${error.message}`);
    }

    return NextResponse.json({
      items: data ?? [],
      totalCount: count ?? 0,
      page,
      pageSize,
    });
  } catch (err) {
    console.error('GET /api/broker/inventory error:', err);
    return jsonError(500, 'INVENTORY_FETCH_FAILED', 'Failed to load inventory.');
  }
}
