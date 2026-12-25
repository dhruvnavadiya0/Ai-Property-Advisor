'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Building2,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type { ListingRow } from '@/lib/db/database.types';
import type { BookingWithDetails } from '@/lib/domain/bookings';
import type { BrokerDashboardPayload } from '@/lib/domain/metrics';
import type { Preferences } from '@/lib/domain/preferences';
import {
  formatAmenityLabel,
  formatInrClient,
  formatIstDate,
  formatIstDateTime,
  formatIstTime,
  formatPaiseClient,
} from '@/lib/utils/format';

const INVENTORY_PAGE_SIZE = 25;

interface BrokerDashboardClientProps {
  initialData: BrokerDashboardPayload;
}

const STATUS_BADGE: Record<string, string> = {
  confirmed: 'bg-forest-50 text-forest-800 border-forest-600/20',
  completed: 'bg-blue-50 text-blue-800 border-blue-200',
  cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
};

function summarizePreferences(raw: unknown): string {
  const p = (raw ?? {}) as Preferences;
  const parts: string[] = [];
  if (p.area) parts.push(p.area);
  if (p.bhk) parts.push(`${p.bhk} BHK`);
  if (p.budgetMaxInr) parts.push(`≤ ${formatInrClient(p.budgetMaxInr)}`);
  if (p.requiredAmenities?.length) {
    parts.push(p.requiredAmenities.map(formatAmenityLabel).join(', '));
  }
  if (p.nearStation) parts.push('Near station');
  return parts.length > 0 ? parts.join(' • ') : 'Direct property selection';
}

export function BrokerDashboardClient({
  initialData,
}: BrokerDashboardClientProps) {
  const [data, setData] = useState<BrokerDashboardPayload>(initialData);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Server-paginated Inventory Explorer state
  const [inventoryAreaFilter, setInventoryAreaFilter] = useState<string>('all');
  const [inventoryItems, setInventoryItems] = useState<ListingRow[]>(
    initialData.inventory.slice(0, INVENTORY_PAGE_SIZE)
  );
  const [inventoryTotalCount, setInventoryTotalCount] = useState<number>(
    initialData.inventoryTotal
  );
  const [inventoryPage, setInventoryPage] = useState<number>(1);
  const [loadingInventory, setLoadingInventory] = useState<boolean>(false);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchInventoryPage = async (area: string, page: number) => {
    setLoadingInventory(true);
    try {
      const sp = new URLSearchParams({
        area,
        page: String(page),
        limit: String(INVENTORY_PAGE_SIZE),
      });
      const res = await fetch(`/api/broker/inventory?${sp.toString()}`);
      if (res.ok) {
        const payload = (await res.json()) as {
          items: ListingRow[];
          totalCount: number;
          page: number;
        };
        setInventoryItems(payload.items);
        setInventoryTotalCount(payload.totalCount);
        setInventoryPage(payload.page);
      }
    } finally {
      setLoadingInventory(false);
    }
  };

  const refreshDashboard = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/broker/dashboard');
      if (res.ok) {
        const next = (await res.json()) as BrokerDashboardPayload;
        setData(next);
      }
      await fetchInventoryPage(inventoryAreaFilter, inventoryPage);
    } finally {
      setRefreshing(false);
    }
  };

  const handleStatusChange = async (
    bookingId: string,
    nextStatus: 'completed' | 'cancelled'
  ) => {
    setUpdatingId(bookingId);
    setError(null);
    try {
      const res = await fetch(`/api/broker/bookings/${bookingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error?.message ?? 'Update failed.');
      }
      await refreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredBookings = data.bookings.filter((b: BookingWithDetails) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      b.reference.toLowerCase().includes(q) ||
      b.buyer_label.toLowerCase().includes(q) ||
      (b.listing?.title.toLowerCase().includes(q) ?? false) ||
      (b.listing?.area.toLowerCase().includes(q) ?? false)
    );
  });

  const upcomingVisits = data.bookings
    .filter((b) => b.status === 'confirmed' && b.slot?.starts_at)
    .sort(
      (a, b) =>
        new Date(a.slot!.starts_at).getTime() -
        new Date(b.slot!.starts_at).getTime()
    )
    .slice(0, 5);

  const maxRegionTotal = Math.max(
    1,
    ...data.regionStats.map((r) => r.total)
  );

  // Aggregate real buyer demand insights from session bookings
  const areaDemand = new Map<string, number>();
  const amenityDemand = new Map<string, number>();
  for (const b of data.bookings) {
    const area = b.listing?.area;
    if (area) areaDemand.set(area, (areaDemand.get(area) ?? 0) + 1);
    const prefs = (b.preference_snapshot ?? {}) as Preferences;
    for (const am of prefs.requiredAmenities ?? []) {
      amenityDemand.set(am, (amenityDemand.get(am) ?? 0) + 1);
    }
  }
  const topDemandedAreas = Array.from(areaDemand.entries()).sort(
    (a, b) => b[1] - a[1]
  );
  const topDemandedAmenities = Array.from(amenityDemand.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  const completionDenominator = data.metrics.confirmed + data.metrics.completed;
  const completionRate =
    completionDenominator > 0
      ? Math.round((data.metrics.completed / completionDenominator) * 100)
      : 0;

  const inventoryTotalPages = Math.max(
    1,
    Math.ceil(inventoryTotalCount / INVENTORY_PAGE_SIZE)
  );
  const invStart =
    inventoryTotalCount === 0
      ? 0
      : (inventoryPage - 1) * INVENTORY_PAGE_SIZE + 1;
  const invEnd = Math.min(
    inventoryTotalCount,
    inventoryPage * INVENTORY_PAGE_SIZE
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Hero Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-forest-600/20 bg-forest-700 px-6 py-5 text-white shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-forest-50">
            <Activity className="h-3 w-3" />
            <span>Demo workspace • appointments in this browser session</span>
          </div>
          <h1 className="mt-2 text-xl font-bold tracking-tight">
            Oakline Realty — Broker Command Center
          </h1>
          <p className="mt-0.5 text-xs text-forest-100">
            Live site-visit schedule, buyer preference snapshots, and regional
            portfolio overview across {data.inventoryTotal.toLocaleString('en-IN')}{' '}
            listings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshDashboard}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/25 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-forest-800 shadow-sm transition hover:bg-forest-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Buyer View</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">Confirmed</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {data.metrics.confirmed}
          </p>
          <p className="mt-1 text-[11px] font-medium text-forest-700">
            {data.metrics.upcomingConfirmed} upcoming IST slots
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">Completed</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {data.metrics.completed}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            {completionRate}% completion rate
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">Cancelled</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-stone-600">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {data.metrics.cancelled}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            Future slots auto-released
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">
              Active Portfolio
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Building2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {data.inventoryAvailable.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            of {data.inventoryTotal.toLocaleString('en-IN')} across{' '}
            {data.regionStats.length} regions
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {/* Middle Analytics & Schedule Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upcoming Schedule Timeline */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-forest-700" />
              <h2 className="text-sm font-semibold text-stone-900">
                Upcoming Site Visit Schedule
              </h2>
            </div>
            <span className="text-xs text-stone-500">
              {upcomingVisits.length} scheduled
            </span>
          </div>

          {upcomingVisits.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <Calendar className="mx-auto h-7 w-7 text-stone-400" />
              <p className="mt-2 text-xs font-medium text-stone-700">
                No upcoming visits in this demo session yet
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                Book a slot from the buyer view and it will appear here
                immediately.
              </p>
              <Link
                href="/"
                className="mt-3 inline-block rounded-lg bg-forest-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
              >
                Browse Properties
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {upcomingVisits.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-forest-700 px-2.5 py-1.5 text-center text-white">
                      <span className="block text-[10px] font-medium uppercase opacity-80">
                        {formatIstDate(b.slot!.starts_at).split(',')[0]}
                      </span>
                      <span className="block text-xs font-bold">
                        {formatIstTime(b.slot!.starts_at)}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-stone-900">
                          {b.listing?.title ?? 'Property'}
                        </span>
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-700 ring-1 ring-stone-200">
                          {b.reference}
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-stone-600">
                        <MapPin className="h-3 w-3 text-forest-600" />
                        <span>
                          {b.listing?.area} • Visitor: {b.buyer_label}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={updatingId === b.id}
                      onClick={() => handleStatusChange(b.id, 'completed')}
                      className="rounded-md border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50"
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === b.id}
                      onClick={() => handleStatusChange(b.id, 'cancelled')}
                      className="rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Regional Portfolio & Buyer Demand Insights */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-forest-700" />
                <h2 className="text-sm font-semibold text-stone-900">
                  Regional Portfolio Distribution
                </h2>
              </div>
              <span className="text-[11px] text-stone-500">Live DB</span>
            </div>

            <div className="mt-4 space-y-3">
              {data.regionStats.map((region) => {
                const pct = Math.round((region.total / maxRegionTotal) * 100);
                return (
                  <div key={region.area}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-stone-800">
                        {region.area}
                      </span>
                      <span className="text-[11px] text-stone-600">
                        {region.total} homes • Avg{' '}
                        {formatPaiseClient(region.avgPricePaise)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-forest-700 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-forest-700" />
              <h2 className="text-sm font-semibold text-stone-900">
                Session Buyer Demand Insights
              </h2>
            </div>

            {data.bookings.length === 0 ? (
              <p className="mt-2 text-xs text-stone-500">
                Demand insights populate as buyers book visits in this session.
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                <div>
                  <p className="text-[11px] font-medium text-stone-500">
                    Booked Regions
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {topDemandedAreas.map(([area, count]) => (
                      <span
                        key={area}
                        className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800"
                      >
                        {area} ({count})
                      </span>
                    ))}
                  </div>
                </div>
                {topDemandedAmenities.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-stone-500">
                      Requested Facilities
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {topDemandedAmenities.map(([am, count]) => (
                        <span
                          key={am}
                          className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-700"
                        >
                          {formatAmenityLabel(am)} ({count})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Full Appointments Table */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-forest-700" />
            <h2 className="text-sm font-semibold text-stone-900">
              All Site Visit Appointments ({filteredBookings.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref, property, buyer…"
                className="rounded-lg border border-stone-200 py-1.5 pl-8 pr-3 text-xs text-stone-800 focus:border-forest-600 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter appointments by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-forest-600 focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {filteredBookings.length === 0 ? (
          <div className="py-10 text-center text-xs text-stone-500">
            No appointments match the current filter in this demo session.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="pb-2.5 pr-4 font-semibold">Reference</th>
                  <th className="pb-2.5 pr-4 font-semibold">Property</th>
                  <th className="pb-2.5 pr-4 font-semibold">Visit Time (IST)</th>
                  <th className="pb-2.5 pr-4 font-semibold">Visitor</th>
                  <th className="pb-2.5 pr-4 font-semibold">Saved Preferences</th>
                  <th className="pb-2.5 pr-4 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredBookings.map((b: BookingWithDetails) => (
                  <tr key={b.id} className="align-top">
                    <td className="py-3 pr-4 font-mono font-bold text-stone-900">
                      {b.reference}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-stone-900">
                        {b.listing?.title ?? 'Unknown'}
                      </p>
                      {b.listing && (
                        <p className="text-[11px] text-stone-500">
                          {b.listing.bhk} BHK • {b.listing.area} •{' '}
                          {formatPaiseClient(b.listing.price_paise)}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-stone-700">
                      {b.slot ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-stone-400" />
                          {formatIstDateTime(b.slot.starts_at)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 pr-4 font-medium text-stone-800">
                      {b.buyer_label}
                    </td>
                    <td className="py-3 pr-4 text-stone-600">
                      {summarizePreferences(b.preference_snapshot)}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_BADGE[b.status] ?? STATUS_BADGE.confirmed
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {b.status === 'confirmed' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updatingId === b.id}
                            onClick={() => handleStatusChange(b.id, 'completed')}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Complete</span>
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === b.id}
                            onClick={() => handleStatusChange(b.id, 'cancelled')}
                            className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                          >
                            <XCircle className="h-3 w-3" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-stone-400">
                          Finalized
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Server-Paginated Read-Only Inventory Explorer */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Read-Only Inventory Explorer
            </h2>
            <p className="text-[11px] text-stone-500">
              Showing {invStart}–{invEnd} of{' '}
              {inventoryTotalCount.toLocaleString('en-IN')} listings
            </p>
          </div>
          <select
            aria-label="Filter inventory by region"
            disabled={loadingInventory}
            value={inventoryAreaFilter}
            onChange={(e) => {
              const nextArea = e.target.value;
              setInventoryAreaFilter(nextArea);
              fetchInventoryPage(nextArea, 1);
            }}
            className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-forest-600 focus:outline-none disabled:opacity-50"
          >
            <option value="all">
              All regions ({data.inventoryTotal.toLocaleString('en-IN')})
            </option>
            {data.regionStats.map((r) => (
              <option key={r.area} value={r.area}>
                {r.area} ({r.total})
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500">
                <th className="pb-2 pr-4 font-semibold">Property</th>
                <th className="pb-2 pr-4 font-semibold">Area</th>
                <th className="pb-2 pr-4 font-semibold">Config</th>
                <th className="pb-2 pr-4 font-semibold">Price</th>
                <th className="pb-2 font-semibold">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loadingInventory
                ? Array.from({ length: 8 }).map((_, idx) => (
                    <tr key={`skel-${idx}`} className="animate-pulse">
                      <td className="py-2.5 pr-4">
                        <div className="h-3.5 w-36 rounded bg-stone-200" />
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="h-3.5 w-20 rounded bg-stone-100" />
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="h-3.5 w-24 rounded bg-stone-100" />
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="h-3.5 w-16 rounded bg-stone-200" />
                      </td>
                      <td className="py-2.5">
                        <div className="h-4 w-16 rounded-full bg-stone-100" />
                      </td>
                    </tr>
                  ))
                : inventoryItems.map((item: ListingRow) => (
                    <tr key={item.id}>
                      <td className="py-2 pr-4 font-medium text-stone-900">
                        <Link
                          href={`/properties/${item.id}`}
                          className="hover:text-forest-700 hover:underline"
                        >
                          {item.title}
                        </Link>
                      </td>
                      <td className="py-2 pr-4 text-stone-600">{item.area}</td>
                      <td className="py-2 pr-4 text-stone-600">
                        {item.bhk} BHK • {item.carpet_sqft} sq.ft
                      </td>
                      <td className="py-2 pr-4 font-medium text-stone-800">
                        {formatPaiseClient(item.price_paise)}
                      </td>
                      <td className="py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            item.available
                              ? 'bg-forest-50 text-forest-800'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {item.available ? 'Available' : 'Unavailable'}
                        </span>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        {inventoryTotalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
            <span className="text-xs text-stone-500">
              Page {inventoryPage} of {inventoryTotalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={inventoryPage <= 1 || loadingInventory}
                onClick={() =>
                  fetchInventoryPage(inventoryAreaFilter, inventoryPage - 1)
                }
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={
                  inventoryPage >= inventoryTotalPages || loadingInventory
                }
                onClick={() =>
                  fetchInventoryPage(inventoryAreaFilter, inventoryPage + 1)
                }
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
