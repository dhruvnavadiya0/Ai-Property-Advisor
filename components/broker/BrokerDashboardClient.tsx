'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Search,
  XCircle,
} from 'lucide-react';
import type { ListingRow } from '@/lib/db/database.types';
import type { BookingWithDetails } from '@/lib/domain/bookings';
import type { BrokerDashboardPayload } from '@/lib/domain/metrics';
import type { Preferences } from '@/lib/domain/preferences';
import {
  formatAmenityLabel,
  formatInrClient,
  formatIstDateTime,
  formatPaiseClient,
} from '@/lib/utils/format';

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
  return parts.length > 0 ? parts.join(' • ') : 'No saved search criteria';
}

export function BrokerDashboardClient({
  initialData,
}: BrokerDashboardClientProps) {
  const [data, setData] = useState<BrokerDashboardPayload>(initialData);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshDashboard = async () => {
    const res = await fetch('/api/broker/dashboard');
    if (res.ok) {
      const next = (await res.json()) as BrokerDashboardPayload;
      setData(next);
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

  return (
    <div className="mx-auto max-w-7xl broker space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3.5 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-stone-900">
            Broker Dashboard
          </h1>
          <p className="text-xs text-stone-500">
            Demo workspace • appointments in this browser session (no login
            required)
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Buyer View</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-stone-500">Confirmed</p>
          <p className="mt-1 text-2xl font-bold text-forest-700">
            {data.metrics.confirmed}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            {data.metrics.upcomingConfirmed} upcoming
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-stone-500">Completed</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            {data.metrics.completed}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">Visited properties</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-stone-500">Cancelled</p>
          <p className="mt-1 text-2xl font-bold text-stone-700">
            {data.metrics.cancelled}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            Future slots released
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-stone-500">
            Available properties
          </p>
          <p className="mt-1 text-2xl font-bold text-stone-900">
            {data.inventoryAvailable}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            of {data.inventoryTotal} total listings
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

      {/* Appointments Table */}
      <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-forest-700" />
            <h2 className="text-sm font-semibold text-stone-900">
              Site Visit Appointments ({filteredBookings.length})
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

      {/* Read-only inventory overview */}
      <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-stone-900">
          Read-Only Inventory Overview (showing {data.inventory.length} of{' '}
          {data.inventoryTotal} fictional listings)
        </h2>
        <div className="mt-3 max-h-72 overflow-y-auto overflow-x-auto">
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
              {data.inventory.map((item: ListingRow) => (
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
      </section>
    </div>
  );
}
