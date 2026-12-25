'use client';

import Link from 'next/link';
import { CalendarCheck2 } from 'lucide-react';
import type { BookingWithDetails } from '@/lib/domain/bookings';
import { formatIstDateTime } from '@/lib/utils/format';

const STATUS_BADGES: Record<string, string> = {
  confirmed: 'bg-forest-50 text-forest-800 border-forest-600/20',
  completed: 'bg-blue-50 text-blue-800 border-blue-200',
  cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
};

export function MyVisitsPanel({ bookings }: { bookings: BookingWithDetails[] }) {
  return (
    <section
      id="my-visits"
      aria-label="My scheduled visits"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="h-4 w-4 text-forest-700" />
          <h2 className="text-sm font-semibold text-stone-900">
            My Demo Visits ({bookings.length})
          </h2>
        </div>
        <Link
          href="/broker"
          className="text-xs font-semibold text-forest-700 hover:underline"
        >
          View in Broker Dashboard →
        </Link>
      </div>

      {bookings.length === 0 ? (
        <p className="mt-2 text-xs text-stone-500">
          No site visits reserved in this browser session yet. Select any
          available property to book a future IST slot.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-stone-100">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-stone-900">
                    {b.reference}
                  </span>
                  <span className="font-semibold text-stone-800">
                    {b.listing?.title ?? 'Property'}
                  </span>
                  <span className="text-stone-500">({b.buyer_label})</span>
                </div>
                {b.slot && (
                  <p className="mt-0.5 text-stone-500">
                    {formatIstDateTime(b.slot.starts_at)}
                  </p>
                )}
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                  STATUS_BADGES[b.status] ?? STATUS_BADGES.confirmed
                }`}
              >
                {b.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
