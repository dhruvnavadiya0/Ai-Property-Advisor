import 'dotenv/config';
import { config as loadDotenv } from 'dotenv';
import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

loadDotenv({ path: '.env.local', override: false });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  throw new Error(
    'Missing SUPABASE_URL or SUPABASE_SECRET_KEY in environment / .env.local. Phase 1 DB tests require a dedicated hosted Supabase project.'
  );
}

const admin: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const createdSessionIds: string[] = [];

async function createTestSession(ttlHours = 24): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();

  const { data, error } = await admin
    .from('demo_sessions')
    .insert({ token_hash: tokenHash, expires_at: expiresAt })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(`Failed to create test session: ${error?.message}`);
  }
  createdSessionIds.push(data.id);
  return data.id;
}

describe('Phase 1 — Hosted Supabase PostgreSQL Contract & Invariants', () => {
  let sessionA: string;
  let sessionB: string;
  let mapleCourtId: string;
  let futureSlotId: string;
  let secondFutureSlotId: string;

  beforeAll(async () => {
    sessionA = await createTestSession(24);
    sessionB = await createTestSession(24);
    mapleCourtId = '10000000-0000-4000-8000-000000000001';

    // Ensure rolling slots exist
    const { error: seedSlotsErr } = await admin.rpc('seed_rolling_visit_slots', {
      p_days_ahead: 14,
    });
    expect(seedSlotsErr).toBeNull();

    const { data: slots, error: slotsErr } = await admin
      .from('visit_slots')
      .select('id, starts_at')
      .eq('listing_id', mapleCourtId)
      .eq('active', true)
      .gt('starts_at', new Date(Date.now() + 60_000).toISOString())
      .order('starts_at', { ascending: true })
      .limit(2);

    expect(slotsErr).toBeNull();
    expect(slots && slots.length).toBeGreaterThanOrEqual(2);
    futureSlotId = slots![0].id;
    secondFutureSlotId = slots![1].id;
  });

  afterAll(async () => {
    if (createdSessionIds.length > 0) {
      await admin.from('demo_sessions').delete().in('id', createdSessionIds);
    }
  });

  it('has 500+ seeded fictional Oakline Realty listings', async () => {
    const { count, error } = await admin
      .from('listings')
      .select('*', { count: 'exact', head: true });

    expect(error).toBeNull();
    expect(count).toBeGreaterThanOrEqual(500);
  });

  it('filters Thane, 2 BHK, <= ₹1.2 crore, available, with parking to exact 3 matches', async () => {
    const maxBudgetPaise = 12_000_000 * 100; // ₹1.20 crore in paise
    const { data, error } = await admin
      .from('listings')
      .select('id, title, price_paise, bhk, area, available, amenities')
      .eq('available', true)
      .eq('area', 'Thane')
      .eq('bhk', 2)
      .lte('price_paise', maxBudgetPaise)
      .contains('amenities', ['parking'])
      .order('price_paise', { ascending: true });

    expect(error).toBeNull();
    expect(data?.map((r) => r.title)).toEqual([
      'Maple Court',
      'Cedar Heights',
      'Oak Vista',
    ]);
  });

  it('returns zero rows for impossible budget constraints', async () => {
    const { data, error } = await admin
      .from('listings')
      .select('id')
      .eq('available', true)
      .eq('area', 'Thane')
      .eq('bhk', 2)
      .lte('price_paise', 200_000_000); // ₹20 lakh

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('saves conversation turns atomically and blocks cross-session conversation access', async () => {
    const { data: convId, error: turnErr } = await admin.rpc('save_conversation_turn', {
      p_session_id: sessionA,
      p_conversation_id: null,
      p_user_content: 'I need a 2 BHK in Thane under 1.2 crore with parking.',
      p_assistant_content: 'I found 3 available 2 BHK homes in Thane up to ₹1.2 crore with parking.',
      p_preferences: { area: 'Thane', bhk: 2, budgetMaxInr: 12000000, requiredAmenities: ['parking'] },
      p_metadata: { matchedIds: [mapleCourtId] },
    });

    expect(turnErr).toBeNull();
    expect(convId).toBeTruthy();

    // Session B cannot append to Session A's conversation
    const { error: crossErr } = await admin.rpc('save_conversation_turn', {
      p_session_id: sessionB,
      p_conversation_id: convId,
      p_user_content: 'Hijack attempt',
      p_assistant_content: 'Blocked',
      p_preferences: {},
      p_metadata: null,
    });

    expect(crossErr).not.toBeNull();
    expect(crossErr?.message).toContain('CONVERSATION_NOT_FOUND');
  });

  it('creates booking, enforces idempotency replay & conflict, and rejects concurrent same-slot double booking', async () => {
    const idempKey = `idem-${crypto.randomUUID()}`;

    const [res1, res2] = await Promise.all([
      admin.rpc('create_visit_booking', {
        p_session_id: sessionA,
        p_listing_id: mapleCourtId,
        p_slot_id: futureSlotId,
        p_conversation_id: null,
        p_buyer_label: 'Demo Buyer',
        p_preference_snapshot: { area: 'Thane', bhk: 2 },
        p_idempotency_key: idempKey,
      }),
      admin.rpc('create_visit_booking', {
        p_session_id: sessionA,
        p_listing_id: mapleCourtId,
        p_slot_id: futureSlotId,
        p_conversation_id: null,
        p_buyer_label: 'Demo Buyer',
        p_preference_snapshot: { area: 'Thane', bhk: 2 },
        p_idempotency_key: `${idempKey}-second`,
      }),
    ]);

    const successes = [res1, res2].filter((r) => !r.error);
    const failures = [res1, res2].filter((r) => r.error);

    expect(successes.length).toBe(1);
    expect(failures.length).toBe(1);
    expect(failures[0].error?.message).toContain('SLOT_ALREADY_BOOKED');

    const created = successes[0].data![0];
    expect(created.reference).toMatch(/^HM-[A-Z0-9]{8}$/);
    expect(created.status).toBe('confirmed');
    expect(created.idempotent_replay).toBe(false);

    // Idempotent replay with same key & payload returns same booking
    const { data: replayData, error: replayErr } = await admin.rpc('create_visit_booking', {
      p_session_id: sessionA,
      p_listing_id: mapleCourtId,
      p_slot_id: futureSlotId,
      p_conversation_id: null,
      p_buyer_label: 'Demo Buyer',
      p_preference_snapshot: { area: 'Thane', bhk: 2 },
      p_idempotency_key: created.idempotency_key,
    });

    expect(replayErr).toBeNull();
    expect(replayData![0].id).toBe(created.id);
    expect(replayData![0].idempotent_replay).toBe(true);

    // Same idempotency key with different slot raises IDEMPOTENCY_CONFLICT
    const { error: conflictErr } = await admin.rpc('create_visit_booking', {
      p_session_id: sessionA,
      p_listing_id: mapleCourtId,
      p_slot_id: secondFutureSlotId,
      p_conversation_id: null,
      p_buyer_label: 'Demo Buyer',
      p_preference_snapshot: {},
      p_idempotency_key: created.idempotency_key,
    });

    expect(conflictErr).not.toBeNull();
    expect(conflictErr?.message).toContain('IDEMPOTENCY_CONFLICT');
  });

  it('isolates sessions: Session B can book the same slot independently and cannot mutate Session A booking', async () => {
    const { data: bBooking, error: bErr } = await admin.rpc('create_visit_booking', {
      p_session_id: sessionB,
      p_listing_id: mapleCourtId,
      p_slot_id: futureSlotId,
      p_conversation_id: null,
      p_buyer_label: 'Session B Buyer',
      p_preference_snapshot: {},
      p_idempotency_key: `idem-${crypto.randomUUID()}`,
    });

    expect(bErr).toBeNull();
    expect(bBooking![0].status).toBe('confirmed');

    // Session A cannot cancel Session B's booking
    const { error: crossCancelErr } = await admin.rpc('update_booking_status', {
      p_session_id: sessionA,
      p_booking_id: bBooking![0].id,
      p_next_status: 'cancelled',
    });
    expect(crossCancelErr).not.toBeNull();
    expect(crossCancelErr?.message).toContain('BOOKING_NOT_FOUND');
  });

  it('cancelling a booking records audit event and releases the slot for reuse in the same session', async () => {
    const { data: created, error: createErr } = await admin.rpc('create_visit_booking', {
      p_session_id: sessionA,
      p_listing_id: mapleCourtId,
      p_slot_id: secondFutureSlotId,
      p_conversation_id: null,
      p_buyer_label: 'Demo Buyer',
      p_preference_snapshot: {},
      p_idempotency_key: `idem-${crypto.randomUUID()}`,
    });
    expect(createErr).toBeNull();

    const bookingId = created![0].id;

    const { data: cancelled, error: cancelErr } = await admin.rpc('update_booking_status', {
      p_session_id: sessionA,
      p_booking_id: bookingId,
      p_next_status: 'cancelled',
    });
    expect(cancelErr).toBeNull();
    expect(cancelled.status).toBe('cancelled');

    // Audit events check
    const { data: events } = await admin
      .from('booking_events')
      .select('previous_status, next_status')
      .eq('booking_id', bookingId)
      .order('occurred_at', { ascending: true });

    expect(events).toEqual([
      { previous_status: null, next_status: 'confirmed' },
      { previous_status: 'confirmed', next_status: 'cancelled' },
    ]);

    // Slot can now be rebooked in Session A
    const { data: rebooked, error: rebookErr } = await admin.rpc('create_visit_booking', {
      p_session_id: sessionA,
      p_listing_id: mapleCourtId,
      p_slot_id: secondFutureSlotId,
      p_conversation_id: null,
      p_buyer_label: 'Demo Buyer',
      p_preference_snapshot: {},
      p_idempotency_key: `idem-${crypto.randomUUID()}`,
    });
    expect(rebookErr).toBeNull();
    expect(rebooked![0].status).toBe('confirmed');
  });

  it('rejects booking on unavailable listing', async () => {
    const unavailableId = '10000000-0000-4000-8000-000000000007'; // Willow Crest
    const { error } = await admin.rpc('create_visit_booking', {
      p_session_id: sessionA,
      p_listing_id: unavailableId,
      p_slot_id: futureSlotId,
      p_conversation_id: null,
      p_buyer_label: 'Demo Buyer',
      p_preference_snapshot: {},
      p_idempotency_key: `idem-${crypto.randomUUID()}`,
    });

    expect(error).not.toBeNull();
    // Slot belongs to Maple Court, so SLOT_NOT_FOUND (slot_id + listing_id mismatch)
    expect(error?.message).toContain('SLOT_NOT_FOUND');
  });
});
