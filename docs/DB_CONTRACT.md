# Database Contract — HomeMatch (AI Property Advisor)

This document is the immutable Phase 1 database contract for all subsequent phases. Any schema or RPC changes must be made via a new reviewed migration in `supabase/migrations/` and reflected here.

## Environment & Security Model

- **Database:** Independent hosted Supabase PostgreSQL project (no Docker required).
- **Timestamps:** Stored in UTC (`timestamptz`). Display and slot generation convert to `Asia/Kolkata`.
- **Currency:** Stored as integer paise (`bigint`, `1 INR = 100 paise`, `1 lakh = 10,000,000 paise`, `1 crore = 1,000,000,000 paise`). No floating-point monetary storage.
- **RLS & Access Control:**
  - All 7 tables have Row Level Security enabled.
  - `demo_sessions`, `conversations`, `messages`, `visit_bookings`, and `booking_events` have all privileges revoked from `anon` and `authenticated`.
  - `listings` and `visit_slots` (`active = true`) allow read-only `SELECT` for `anon`/`authenticated`.
  - All mutations and session-scoped queries run exclusively on the Next.js server using `SUPABASE_SECRET_KEY` (`service_role`).

## Migrations

Apply in order via Supabase SQL Editor (or linked Supabase CLI):

1. [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql)
2. [`supabase/migrations/0002_rpcs.sql`](../supabase/migrations/0002_rpcs.sql)
3. [`supabase/seed.sql`](../supabase/seed.sql)

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `listings` | Fictional Oakline Realty inventory (26 properties) | `bhk > 0`, `price_paise > 0`, `carpet_sqft > 0`, `property_type in ('apartment','villa','penthouse','studio')`, `transaction_type = 'sale'` |
| `demo_sessions` | Anonymous browser demo sessions | `token_hash` unique (SHA-256 hex), `expires_at > created_at` |
| `conversations` | Session-scoped chat & preference state | FK `session_id -> demo_sessions`, `unique (id, session_id)` |
| `messages` | User & assistant chat history | Composite FK `(conversation_id, session_id) -> conversations(id, session_id)` |
| `visit_slots` | Future IST visit slots per listing | `ends_at > starts_at`, `unique (listing_id, starts_at)`, `unique (id, listing_id)` |
| `visit_bookings` | Session-scoped site visit reservations | Composite FKs to `visit_slots(id, listing_id)` & `conversations(id, session_id)`, `unique (session_id, idempotency_key)`, partial unique index `uq_active_booking_per_session_slot` on `(session_id, slot_id)` where `status in ('confirmed','completed')` |
| `booking_events` | Immutable status transition audit log | Composite FK `(booking_id, session_id) -> visit_bookings(id, session_id)` |

## Server-Only RPCs (`service_role` only)

- `seed_rolling_visit_slots(p_days_ahead integer default 14) -> integer`: Idempotently seeds `10:00`, `11:30`, `15:00`, `16:30` IST slots for available listings.
- `save_conversation_turn(p_session_id, p_conversation_id, p_user_content, p_assistant_content, p_preferences, p_metadata) -> uuid`: Atomically validates session, creates/updates conversation, and inserts user + assistant messages.
- `create_visit_booking(p_session_id, p_listing_id, p_slot_id, p_conversation_id, p_buyer_label, p_preference_snapshot, p_idempotency_key)`: Atomically locks slot, validates future/active/available, enforces idempotency replay & conflict, inserts booking + initial `booking_events` row, and generates `HM-XXXXXXXX` reference.
- `update_booking_status(p_session_id, p_booking_id, p_next_status)`: Atomically transitions `confirmed -> completed | cancelled`, writes `booking_events`, and releases cancelled slots for reuse.
- `cleanup_expired_sessions() -> integer`: Removes expired `demo_sessions`.

## Seeded Benchmark Expectations

- Total listings: **26** (8 Thane, 6 Mulund, 6 Dombivli, 6 Navi Mumbai).
- `area = 'Thane'`, `bhk = 2`, `price_paise <= 1200000000` (₹1.20 Cr), `available = true`, `amenities @> ['parking']` returns exact 3 matches:
  1. `Maple Court` (₹95 lakh)
  2. `Cedar Heights` (₹1.10 crore)
  3. `Oak Vista` (₹1.18 crore)
- `Linden Residency` (₹1.05 Cr, no parking), `Willow Crest` (₹98 lakh, `available = false`), and `Birchwood Terraces` (₹1.28 Cr) are excluded by those filters.
