import type {
  BookingStatus,
  CreateVisitBookingResult,
  ListingRow,
  VisitBookingRow,
  VisitSlotRow,
} from '@/lib/db/database.types';
import { getSupabaseServerClient } from '@/lib/db/server';
import type { Preferences } from './preferences';

export interface SlotWithOccupancy extends VisitSlotRow {
  isBookedInSession: boolean;
}

export interface BookingWithDetails extends VisitBookingRow {
  listing: Pick<
    ListingRow,
    'id' | 'title' | 'area' | 'locality' | 'bhk' | 'price_paise' | 'property_type'
  > | null;
  slot: Pick<VisitSlotRow, 'id' | 'starts_at' | 'ends_at'> | null;
}

export class BookingDomainError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'BookingDomainError';
  }
}

export async function getAvailableSlotsForListing(
  listingId: string,
  sessionId: string
): Promise<SlotWithOccupancy[]> {
  const db = getSupabaseServerClient();
  const nowIso = new Date().toISOString();

  const [slotsRes, bookingsRes] = await Promise.all([
    db
      .from('visit_slots')
      .select('*')
      .eq('listing_id', listingId)
      .eq('active', true)
      .gt('starts_at', nowIso)
      .order('starts_at', { ascending: true }),
    db
      .from('visit_bookings')
      .select('slot_id')
      .eq('session_id', sessionId)
      .eq('listing_id', listingId)
      .in('status', ['confirmed', 'completed']),
  ]);

  if (slotsRes.error) {
    throw new Error(`Failed to load visit slots: ${slotsRes.error.message}`);
  }
  if (bookingsRes.error) {
    throw new Error(`Failed to check slot occupancy: ${bookingsRes.error.message}`);
  }

  let slotRows = (slotsRes.data ?? []) as VisitSlotRow[];

  // Auto-replenish rolling 14-day IST slots if future slots ever expire in production
  if (slotRows.length === 0) {
    await db.rpc('seed_rolling_visit_slots', { p_days_ahead: 14 });
    const refreshed = await db
      .from('visit_slots')
      .select('*')
      .eq('listing_id', listingId)
      .eq('active', true)
      .gt('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: true });
    if (!refreshed.error && refreshed.data) {
      slotRows = refreshed.data as VisitSlotRow[];
    }
  }

  const bookedSlotIds = new Set(
    (bookingsRes.data ?? []).map((b: { slot_id: string }) => b.slot_id)
  );

  return slotRows.map((slot) => ({
    ...slot,
    isBookedInSession: bookedSlotIds.has(slot.id),
  }));
}

export async function createVisitBooking(params: {
  sessionId: string;
  listingId: string;
  slotId: string;
  conversationId: string | null;
  buyerLabel: string;
  preferenceSnapshot: Preferences;
  idempotencyKey: string;
}): Promise<CreateVisitBookingResult> {
  const db = getSupabaseServerClient();

  const { data, error } = await db.rpc('create_visit_booking', {
    p_session_id: params.sessionId,
    p_listing_id: params.listingId,
    p_slot_id: params.slotId,
    p_conversation_id: params.conversationId,
    p_buyer_label: params.buyerLabel,
    p_preference_snapshot: params.preferenceSnapshot,
    p_idempotency_key: params.idempotencyKey,
  });

  if (error) {
    const msg = error.message ?? '';
    if (msg.includes('SLOT_ALREADY_BOOKED')) {
      throw new BookingDomainError(
        'SLOT_ALREADY_BOOKED',
        409,
        'This visit slot is already reserved in your current demo session.'
      );
    }
    if (msg.includes('IDEMPOTENCY_CONFLICT')) {
      throw new BookingDomainError(
        'IDEMPOTENCY_CONFLICT',
        409,
        'A different booking was already submitted with this request key.'
      );
    }
    if (msg.includes('SLOT_NOT_FOUND') || msg.includes('CONVERSATION_NOT_FOUND')) {
      throw new BookingDomainError(
        'NOT_FOUND',
        404,
        'The selected property or visit slot could not be found.'
      );
    }
    if (
      msg.includes('SLOT_IN_PAST') ||
      msg.includes('SLOT_INACTIVE') ||
      msg.includes('LISTING_UNAVAILABLE') ||
      msg.includes('INVALID_')
    ) {
      throw new BookingDomainError(
        'INVALID_BOOKING_REQUEST',
        400,
        'This slot is no longer available for booking. Please select a future slot.'
      );
    }
    if (msg.includes('SESSION_INVALID_OR_EXPIRED')) {
      throw new BookingDomainError(
        'SESSION_EXPIRED',
        401,
        'Demo session expired. Reload to start a fresh demo workspace.'
      );
    }
    throw new Error(`Booking failed: ${msg}`);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error('Booking RPC returned no row.');
  }

  return row as CreateVisitBookingResult;
}

export async function getBookingsForSession(
  sessionId: string
): Promise<BookingWithDetails[]> {
  const db = getSupabaseServerClient();

  const { data, error } = await db
    .from('visit_bookings')
    .select(
      `
      *,
      listing:listings(id, title, area, locality, bhk, price_paise, property_type),
      slot:visit_slots(id, starts_at, ends_at)
    `
    )
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load bookings: ${error.message}`);
  }

  return (data ?? []) as BookingWithDetails[];
}

export async function updateBrokerBookingStatus(params: {
  sessionId: string;
  bookingId: string;
  nextStatus: Extract<BookingStatus, 'completed' | 'cancelled'>;
}): Promise<VisitBookingRow> {
  const db = getSupabaseServerClient();

  const { data, error } = await db.rpc('update_booking_status', {
    p_session_id: params.sessionId,
    p_booking_id: params.bookingId,
    p_next_status: params.nextStatus,
  });

  if (error) {
    const msg = error.message ?? '';
    if (msg.includes('BOOKING_NOT_FOUND')) {
      throw new BookingDomainError(
        'BOOKING_NOT_FOUND',
        404,
        'Appointment not found in this demo session.'
      );
    }
    if (msg.includes('INVALID_STATUS_TRANSITION')) {
      throw new BookingDomainError(
        'INVALID_STATUS_TRANSITION',
        409,
        'Only confirmed appointments can be marked completed or cancelled.'
      );
    }
    throw new Error(`Failed to update appointment status: ${msg}`);
  }

  return data as VisitBookingRow;
}
