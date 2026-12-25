-- Phase 1: Atomic RPCs and slot maintenance functions
-- Executed server-side via Supabase service_role (secret key).

-- 1. Idempotent rolling future visit slot generator (Asia/Kolkata: 10:00, 11:30, 15:00, 16:30)
create or replace function public.seed_rolling_visit_slots(p_days_ahead integer default 14)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer := 0;
  v_today_ist date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_days_ahead < 1 or p_days_ahead > 60 then
    raise exception 'INVALID_DAYS_AHEAD: must be between 1 and 60' using errcode = 'P0001';
  end if;

  with target_days as (
    select (v_today_ist + g.day_offset) as slot_date
    from generate_series(0, p_days_ahead - 1) as g(day_offset)
  ),
  slot_times as (
    select unnest(array['10:00'::time, '11:30'::time, '15:00'::time, '16:30'::time]) as start_local
  ),
  candidate_slots as (
    select
      l.id as listing_id,
      ((d.slot_date + t.start_local) at time zone 'Asia/Kolkata') as starts_at,
      (((d.slot_date + t.start_local) + interval '60 minutes') at time zone 'Asia/Kolkata') as ends_at
    from public.listings l
    cross join target_days d
    cross join slot_times t
    where l.available = true
      and ((d.slot_date + t.start_local) at time zone 'Asia/Kolkata') > (now() + interval '30 minutes')
  ),
  inserted as (
    insert into public.visit_slots (listing_id, starts_at, ends_at, active)
    select listing_id, starts_at, ends_at, true
    from candidate_slots
    on conflict (listing_id, starts_at) do nothing
    returning 1
  )
  select count(*) into v_inserted from inserted;

  return v_inserted;
end;
$$;

-- 2. Atomic conversation turn + preference update
create or replace function public.save_conversation_turn(
  p_session_id uuid,
  p_conversation_id uuid,
  p_user_content text,
  p_assistant_content text,
  p_preferences jsonb,
  p_metadata jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conv_id uuid;
  v_session_expires timestamptz;
begin
  select expires_at into v_session_expires
  from public.demo_sessions
  where id = p_session_id
  for update;

  if not found or v_session_expires <= now() then
    raise exception 'SESSION_INVALID_OR_EXPIRED' using errcode = 'P0001';
  end if;

  if p_conversation_id is null then
    insert into public.conversations (session_id, preferences)
    values (p_session_id, coalesce(p_preferences, '{}'::jsonb))
    returning id into v_conv_id;
  else
    select id into v_conv_id
    from public.conversations
    where id = p_conversation_id and session_id = p_session_id
    for update;

    if not found then
      raise exception 'CONVERSATION_NOT_FOUND' using errcode = 'P0001';
    end if;

    update public.conversations
    set preferences = coalesce(p_preferences, '{}'::jsonb),
        updated_at = now()
    where id = v_conv_id and session_id = p_session_id;
  end if;

  insert into public.messages (session_id, conversation_id, role, content, metadata)
  values
    (p_session_id, v_conv_id, 'user', p_user_content, null),
    (p_session_id, v_conv_id, 'assistant', p_assistant_content, p_metadata);

  update public.demo_sessions
  set last_seen_at = now()
  where public.demo_sessions.id = p_session_id;

  return v_conv_id;
end;
$$;

-- 3. Atomic site-visit booking creation with slot locking, idempotency, and audit event
create or replace function public.create_visit_booking(
  p_session_id uuid,
  p_listing_id uuid,
  p_slot_id uuid,
  p_conversation_id uuid,
  p_buyer_label text,
  p_preference_snapshot jsonb,
  p_idempotency_key text
)
returns table (
  id uuid,
  session_id uuid,
  listing_id uuid,
  slot_id uuid,
  conversation_id uuid,
  buyer_label text,
  preference_snapshot jsonb,
  reference text,
  status text,
  idempotency_key text,
  created_at timestamptz,
  updated_at timestamptz,
  idempotent_replay boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_expires timestamptz;
  v_existing public.visit_bookings%rowtype;
  v_slot public.visit_slots%rowtype;
  v_listing_available boolean;
  v_clean_label text := trim(coalesce(p_buyer_label, 'Demo Buyer'));
  v_clean_key text := trim(coalesce(p_idempotency_key, ''));
  v_reference text;
  v_created public.visit_bookings%rowtype;
begin
  if char_length(v_clean_label) = 0 then
    v_clean_label := 'Demo Buyer';
  end if;

  if char_length(v_clean_label) > 80 then
    raise exception 'INVALID_BUYER_LABEL' using errcode = 'P0001';
  end if;

  if char_length(v_clean_key) < 8 or char_length(v_clean_key) > 128 then
    raise exception 'INVALID_IDEMPOTENCY_KEY' using errcode = 'P0001';
  end if;

  -- Verify session active
  select ds.expires_at into v_session_expires
  from public.demo_sessions ds
  where ds.id = p_session_id
  for update;

  if not found or v_session_expires <= now() then
    raise exception 'SESSION_INVALID_OR_EXPIRED' using errcode = 'P0001';
  end if;

  -- Check idempotency key first
  select vb.* into v_existing
  from public.visit_bookings vb
  where vb.session_id = p_session_id
    and vb.idempotency_key = v_clean_key;

  if found then
    if v_existing.listing_id = p_listing_id
       and v_existing.slot_id = p_slot_id
       and v_existing.buyer_label = v_clean_label then
      return query
      select
        v_existing.id, v_existing.session_id, v_existing.listing_id, v_existing.slot_id,
        v_existing.conversation_id, v_existing.buyer_label, v_existing.preference_snapshot,
        v_existing.reference, v_existing.status, v_existing.idempotency_key,
        v_existing.created_at, v_existing.updated_at, true;
      return;
    else
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
  end if;

  -- Lock and validate slot
  select vs.* into v_slot
  from public.visit_slots vs
  where vs.id = p_slot_id
  for update;

  if not found or v_slot.listing_id <> p_listing_id then
    raise exception 'SLOT_NOT_FOUND' using errcode = 'P0001';
  end if;

  if not v_slot.active then
    raise exception 'SLOT_INACTIVE' using errcode = 'P0001';
  end if;

  if v_slot.starts_at <= now() then
    raise exception 'SLOT_IN_PAST' using errcode = 'P0001';
  end if;

  -- Validate listing is available
  select l.available into v_listing_available
  from public.listings l
  where l.id = p_listing_id;

  if not found or not v_listing_available then
    raise exception 'LISTING_UNAVAILABLE' using errcode = 'P0001';
  end if;

  -- Validate optional conversation belongs to this session
  if p_conversation_id is not null then
    perform 1
    from public.conversations c
    where c.id = p_conversation_id and c.session_id = p_session_id;

    if not found then
      raise exception 'CONVERSATION_NOT_FOUND' using errcode = 'P0001';
    end if;
  end if;

  -- Generate server-side unique reference
  v_reference := 'HM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  begin
    insert into public.visit_bookings (
      session_id,
      listing_id,
      slot_id,
      conversation_id,
      buyer_label,
      preference_snapshot,
      reference,
      status,
      idempotency_key
    )
    values (
      p_session_id,
      p_listing_id,
      p_slot_id,
      p_conversation_id,
      v_clean_label,
      coalesce(p_preference_snapshot, '{}'::jsonb),
      v_reference,
      'confirmed',
      v_clean_key
    )
    returning * into v_created;
  exception
    when unique_violation then
      raise exception 'SLOT_ALREADY_BOOKED' using errcode = 'P0001';
  end;

  insert into public.booking_events (session_id, booking_id, previous_status, next_status)
  values (p_session_id, v_created.id, null, 'confirmed');

  update public.demo_sessions
  set last_seen_at = now()
  where public.demo_sessions.id = p_session_id;

  return query
  select
    v_created.id, v_created.session_id, v_created.listing_id, v_created.slot_id,
    v_created.conversation_id, v_created.buyer_label, v_created.preference_snapshot,
    v_created.reference, v_created.status, v_created.idempotency_key,
    v_created.created_at, v_created.updated_at, false;
end;
$$;

-- 4. Atomic broker status transition (confirmed -> completed | cancelled)
create or replace function public.update_booking_status(
  p_session_id uuid,
  p_booking_id uuid,
  p_next_status text
)
returns public.visit_bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_expires timestamptz;
  v_booking public.visit_bookings%rowtype;
begin
  if p_next_status not in ('completed', 'cancelled') then
    raise exception 'INVALID_NEXT_STATUS' using errcode = 'P0001';
  end if;

  select expires_at into v_session_expires
  from public.demo_sessions
  where id = p_session_id;

  if not found or v_session_expires <= now() then
    raise exception 'SESSION_INVALID_OR_EXPIRED' using errcode = 'P0001';
  end if;

  select * into v_booking
  from public.visit_bookings
  where id = p_booking_id
    and session_id = p_session_id
  for update;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status <> 'confirmed' then
    raise exception 'INVALID_STATUS_TRANSITION' using errcode = 'P0001';
  end if;

  update public.visit_bookings
  set status = p_next_status,
      updated_at = now()
  where id = p_booking_id
    and session_id = p_session_id
  returning * into v_booking;

  insert into public.booking_events (session_id, booking_id, previous_status, next_status)
  values (p_session_id, v_booking.id, 'confirmed', p_next_status);

  update public.demo_sessions
  set last_seen_at = now()
  where public.demo_sessions.id = p_session_id;

  return v_booking;
end;
$$;

-- 5. Maintenance: remove expired anonymous demo sessions
create or replace function public.cleanup_expired_sessions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  with deleted as (
    delete from public.demo_sessions
    where expires_at <= now()
    returning 1
  )
  select count(*) into v_deleted from deleted;

  return v_deleted;
end;
$$;

-- Restrict RPC execution to service_role only (never anon/authenticated directly)
revoke all on function public.seed_rolling_visit_slots(integer) from public, anon, authenticated;
grant execute on function public.seed_rolling_visit_slots(integer) to service_role;

revoke all on function public.save_conversation_turn(uuid, uuid, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_conversation_turn(uuid, uuid, text, text, jsonb, jsonb) to service_role;

revoke all on function public.create_visit_booking(uuid, uuid, uuid, uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.create_visit_booking(uuid, uuid, uuid, uuid, text, jsonb, text) to service_role;

revoke all on function public.update_booking_status(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.update_booking_status(uuid, uuid, text) to service_role;

revoke all on function public.cleanup_expired_sessions() from public, anon, authenticated;
grant execute on function public.cleanup_expired_sessions() to service_role;
