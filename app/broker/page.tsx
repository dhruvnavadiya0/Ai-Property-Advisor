import { Navbar } from '@/components/ui/Navbar';
import { BrokerDashboardClient } from '@/components/broker/BrokerDashboardClient';
import { getBrokerDashboardData } from '@/lib/domain/metrics';
import { getInventoryOverview } from '@/lib/domain/search';
import { getActiveSessionFromCookie } from '@/lib/session/session';

export const dynamic = 'force-dynamic';

export default async function BrokerPage() {
  const session = await getActiveSessionFromCookie();

  const initialData = session
    ? await getBrokerDashboardData(session.sessionId)
    : await (async () => {
        const overview = await getInventoryOverview(25);
        return {
          metrics: {
            total: 0,
            confirmed: 0,
            completed: 0,
            cancelled: 0,
            upcomingConfirmed: 0,
          },
          bookings: [],
          inventory: overview.items,
          inventoryTotal: overview.totalCount,
          inventoryAvailable: overview.availableCount,
          regionStats: overview.regionStats,
        };
      })();

  return (
    <div className="min-h-screen bg-cream">
      <Navbar />
      <main>
        <BrokerDashboardClient initialData={initialData} />
      </main>
    </div>
  );
}
