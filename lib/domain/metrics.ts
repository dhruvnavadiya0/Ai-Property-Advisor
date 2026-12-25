import type { ListingRow } from '@/lib/db/database.types';
import { getBookingsForSession, type BookingWithDetails } from './bookings';
import { getInventoryOverview, type RegionStat } from './search';

export interface BrokerMetrics {
  total: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  upcomingConfirmed: number;
}

export interface BrokerDashboardPayload {
  metrics: BrokerMetrics;
  bookings: BookingWithDetails[];
  inventory: ListingRow[];
  inventoryTotal: number;
  inventoryAvailable: number;
  regionStats: RegionStat[];
}

export async function getBrokerDashboardData(
  sessionId: string
): Promise<BrokerDashboardPayload> {
  const [bookings, overview] = await Promise.all([
    getBookingsForSession(sessionId),
    getInventoryOverview(25),
  ]);

  const nowMs = Date.now();
  let confirmed = 0;
  let completed = 0;
  let cancelled = 0;
  let upcomingConfirmed = 0;

  for (const b of bookings) {
    if (b.status === 'confirmed') {
      confirmed += 1;
      const startsMs = b.slot?.starts_at ? new Date(b.slot.starts_at).getTime() : 0;
      if (startsMs > nowMs) {
        upcomingConfirmed += 1;
      }
    } else if (b.status === 'completed') {
      completed += 1;
    } else if (b.status === 'cancelled') {
      cancelled += 1;
    }
  }

  return {
    metrics: {
      total: bookings.length,
      confirmed,
      completed,
      cancelled,
      upcomingConfirmed,
    },
    bookings,
    inventory: overview.items,
    inventoryTotal: overview.totalCount,
    inventoryAvailable: overview.availableCount,
    regionStats: overview.regionStats,
  };
}
