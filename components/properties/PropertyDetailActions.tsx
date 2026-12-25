'use client';

import { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import type { ListingRow } from '@/lib/db/database.types';
import { BookingModal } from '@/components/booking/BookingModal';

export function PropertyDetailActions({
  listing,
  conversationId,
}: {
  listing: ListingRow;
  conversationId: string | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        disabled={!listing.available}
        onClick={() => setOpen(true)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:bg-stone-300"
      >
        <CalendarCheck className="h-4 w-4" />
        <span>
          {listing.available
            ? 'Schedule Site Visit'
            : 'Currently Unavailable for Visits'}
        </span>
      </button>

      {open && (
        <BookingModal
          listing={listing}
          conversationId={conversationId}
          onClose={() => setOpen(false)}
          onBooked={() => {}}
        />
      )}
    </>
  );
}
