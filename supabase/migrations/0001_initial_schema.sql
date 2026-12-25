-- Phase 1: Initial Schema for HomeMatch (AI Property Advisor)
-- Independent dedicated PostgreSQL / Supabase database.
-- All timestamps are UTC; currency is stored as integer paise (bigint).

create extension if not exists pgcrypto;

-- 1. Fictional property inventory (read-only template data)
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  area text not null,
  locality text not null,
  transaction_type text not null default 'sale'
    check (transaction_type in ('sale')),
  property_type text not null
    check (property_type in ('apartment', 'villa', 'penthouse', 'studio')),
  bhk integer not null
    check (bhk > 0 and bhk <= 10),
  price_paise bigint not null
    check (price_paise > 0),
  carpet_sqft integer not null
    check (carpet_sqft > 0),
  amenities text[] not null default '{}',
  distance_to_station_m integer null
    check (distance_to_station_m is null or distance_to_station_m >= 0),
  description text not null,
  available boolean not null default true,
  image_url text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Anonymous demo sessions (token hash only, never plaintext token)
create table if not exists public.demo_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  check (expires_at > created_at)
);

-- 3. Session-scoped conversations & structured preferences
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.demo_sessions(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, session_id)
);

-- 4. Conversation messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  metadata jsonb null,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, session_id)
    references public.conversations(id, session_id)
    on delete cascade
);

-- 5. Visit slots for fictional listings
create table if not exists public.visit_slots (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (listing_id, starts_at),
  unique (id, listing_id)
);

-- 6. Session-scoped site visit bookings
create table if not exists public.visit_bookings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.demo_sessions(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete restrict,
  slot_id uuid not null,
  conversation_id uuid null,
  buyer_label text not null default 'Demo Buyer'
    check (char_length(trim(buyer_label)) between 1 and 80),
  preference_snapshot jsonb not null default '{}'::jsonb,
  reference text not null unique,
  status text not null default 'confirmed'
    check (status in ('confirmed', 'completed', 'cancelled')),
  idempotency_key text not null
    check (char_length(trim(idempotency_key)) between 8 and 128),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (slot_id, listing_id)
    references public.visit_slots(id, listing_id)
    on delete restrict,
  foreign key (conversation_id, session_id)
    references public.conversations(id, session_id)
    on delete set null,
  unique (session_id, idempotency_key),
  unique (id, session_id)
);

-- 7. Booking status audit events
create table if not exists public.booking_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  booking_id uuid not null,
  previous_status text null
    check (previous_status is null or previous_status in ('confirmed', 'completed', 'cancelled')),
  next_status text not null
    check (next_status in ('confirmed', 'completed', 'cancelled')),
  occurred_at timestamptz not null default now(),
  foreign key (booking_id, session_id)
    references public.visit_bookings(id, session_id)
    on delete cascade
);

-- Indexes
create index if not exists idx_listings_search
  on public.listings (available, area, bhk, price_paise);

create index if not exists idx_listings_amenities
  on public.listings using gin (amenities);

create index if not exists idx_visit_slots_listing_starts
  on public.visit_slots (listing_id, starts_at)
  where active = true;

create index if not exists idx_conversations_session
  on public.conversations (session_id, updated_at desc);

create index if not exists idx_messages_conversation
  on public.messages (conversation_id, created_at asc);

create index if not exists idx_visit_bookings_session_status
  on public.visit_bookings (session_id, status, created_at desc);

-- Partial unique index: at most one active (confirmed/completed) booking per slot per session.
-- Cancelled bookings release the slot for reuse in the same session.
create unique index if not exists uq_active_booking_per_session_slot
  on public.visit_bookings (session_id, slot_id)
  where status in ('confirmed', 'completed');

create index if not exists idx_booking_events_booking
  on public.booking_events (booking_id, occurred_at asc);

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_listings_updated_at on public.listings;
create trigger trg_listings_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_visit_bookings_updated_at on public.visit_bookings;
create trigger trg_visit_bookings_updated_at
  before update on public.visit_bookings
  for each row execute function public.set_updated_at();

-- Row Level Security & Grants
alter table public.listings enable row level security;
alter table public.demo_sessions enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.visit_slots enable row level security;
alter table public.visit_bookings enable row level security;
alter table public.booking_events enable row level security;

-- Lock down direct anon/authenticated access to all session/booking tables.
revoke all on table public.demo_sessions from anon, authenticated;
revoke all on table public.conversations from anon, authenticated;
revoke all on table public.messages from anon, authenticated;
revoke all on table public.visit_bookings from anon, authenticated;
revoke all on table public.booking_events from anon, authenticated;

-- Public read-only access only for intentionally exposed fictional listings & active slots
revoke all on table public.listings from anon, authenticated;
grant select on table public.listings to anon, authenticated;

revoke all on table public.visit_slots from anon, authenticated;
grant select on table public.visit_slots to anon, authenticated;

drop policy if exists "Public read fictional listings" on public.listings;
create policy "Public read fictional listings"
  on public.listings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read active visit slots" on public.visit_slots;
create policy "Public read active visit slots"
  on public.visit_slots
  for select
  to anon, authenticated
  using (active = true);
