'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, X } from 'lucide-react';
import type { ListingRow, VisitBookingRow } from '@/lib/db/database.types';
import type { SlotWithOccupancy } from '@/lib/domain/bookings';
import {
  formatIstDate,
  formatIstDateTime,
  formatIstTime,
  formatPaiseClient,
} from '@/lib/utils/format';

interface BookingModalProps {
  listing: ListingRow;
  conversationId: string | null;
  onClose: () => void;
  onBooked: (booking: VisitBookingRow) => void;
}

export function BookingModal({
  listing,
  conversationId,
  onClose,
  onBooked,
}: BookingModalProps) {
  const [slots, setSlots] = useState<SlotWithOccupancy[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [buyerLabel, setBuyerLabel] = useState('Demo Buyer');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<VisitBookingRow | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    setError(null);

    fetch(`/api/listings/${listing.id}/slots`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message ?? 'Failed to load slots');
        return data.slots as SlotWithOccupancy[];
      })
      .then((loaded) => {
        if (!active) return;
        setSlots(loaded);
        const firstOpen = loaded.find((s) => !s.isBookedInSession);
        setSelectedSlotId(firstOpen?.id ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load slots.');
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [listing.id]);

  // Group slots by IST date
  const groupedByDate = slots.reduce<Record<string, SlotWithOccupancy[]>>(
    (acc, slot) => {
      const dateKey = formatIstDate(slot.starts_at);
      if (!acc[dateKey]) acc[dateKey] = [];
      acc[dateKey].push(slot);
      return acc;
    },
    {}
  );

  const handleConfirm = async () => {
    if (!selectedSlotId || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          slotId: selectedSlotId,
          conversationId,
          buyerLabel: buyerLabel.trim() || 'Demo Buyer',
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Generate a fresh key if user wants to pick a different slot after a conflict
        setIdempotencyKey(
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`
        );
        throw new Error(data.error?.message ?? 'Could not confirm booking.');
      }

      setConfirmed(data.booking);
      onBooked(data.booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="booking-modal-title"
              className="text-lg font-bold text-stone-900"
            >
              {confirmed ? 'Site Visit Confirmed' : `Schedule Visit — ${listing.title}`}
            </h2>
            <p className="mt-0.5 text-xs text-stone-600">
              {listing.bhk} BHK • {listing.locality} •{' '}
              {formatPaiseClient(listing.price_paise)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {confirmed ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-forest-600/30 bg-forest-50 p-4">
              <div className="flex items-center gap-2 text-forest-800">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm font-semibold">
                  Demo appointment saved
                </span>
              </div>
              <dl className="mt-3 space-y-1.5 text-xs text-stone-700">
                <div className="flex justify-between">
                  <dt className="text-stone-500">Reference</dt>
                  <dd className="font-mono font-bold text-stone-900">
                    {confirmed.reference}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-stone-500">Property</dt>
                  <dd className="font-medium text-stone-900">{listing.title}</dd>
                </div>
                {selectedSlot && (
                  <div className="flex justify-between">
                    <dt className="text-stone-500">Visit Time</dt>
                    <dd className="font-medium text-stone-900">
                      {formatIstDateTime(selectedSlot.starts_at)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-stone-500">Visitor Label</dt>
                  <dd className="font-medium text-stone-900">
                    {confirmed.buyer_label}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/broker"
                className="flex-1 rounded-lg bg-forest-700 px-4 py-2.5 text-center text-xs font-semibold text-white hover:bg-forest-800"
              >
                Open Broker Dashboard
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-200 px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-stone-700">
                Visitor label (fictional demo name only — no real contact info)
              </span>
              <input
                type="text"
                maxLength={80}
                value={buyerLabel}
                onChange={(e) => setBuyerLabel(e.target.value)}
                placeholder="Demo Buyer"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm text-stone-900 focus:border-forest-600 focus:outline-none"
              />
            </label>

            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <Calendar className="h-4 w-4 text-forest-700" />
                <span>Select an upcoming slot (IST)</span>
              </div>

              {loadingSlots ? (
                <p className="py-6 text-center text-xs text-stone-500">
                  Loading upcoming slots…
                </p>
              ) : slots.length === 0 ? (
                <p className="rounded-lg bg-stone-50 p-4 text-xs text-stone-600">
                  No upcoming slots are available for this listing.
                </p>
              ) : (
                <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                  {Object.entries(groupedByDate)
                    .slice(0, 7)
                    .map(([dateLabel, daySlots]) => (
                      <div key={dateLabel}>
                        <p className="mb-1.5 text-xs font-semibold text-stone-600">
                          {dateLabel}
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {daySlots.map((slot) => {
                            const selected = selectedSlotId === slot.id;
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={slot.isBookedInSession}
                                onClick={() => setSelectedSlotId(slot.id)}
                                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition ${
                                  slot.isBookedInSession
                                    ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400 line-through'
                                    : selected
                                      ? 'border-forest-700 bg-forest-700 text-white'
                                      : 'border-stone-200 bg-white text-stone-700 hover:border-forest-600'
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                <span>{formatIstTime(slot.starts_at)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-stone-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedSlotId || submitting}
                onClick={handleConfirm}
                className="rounded-lg bg-forest-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-forest-800 disabled:opacity-50"
              >
                {submitting ? 'Confirming…' : 'Confirm Site Visit'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
