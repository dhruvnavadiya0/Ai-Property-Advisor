the thing with the property is almost all of them same sub preferences like for mumbai almost all of them have the same facilities so if i choose something that is not in the same category it gives me 0 result that shouldn't be the case all of them should have a randomized facility even when they are in mumbai or thane or anywhere they all share the same facility group so change it and make it like all of them different facility even under a same region like mumbai or thane or etc also add 500 more property to widen the range of search and add few more features which you think make the expe# Implementation Progress — HomeMatch (AI Property Advisor)

## Phase 1 — Database First (PASSED)
- **Verified:** `2026-12-22` against dedicated hosted Supabase PostgreSQL project.
- **Checks passed (`npm run db:test` — 8/8 passed):**
  - 26 seeded fictional Oakline Realty listings verified.
  - Thane, 2 BHK, `<= ₹1.20 crore`, `available = true`, `parking` returned exact 3 matches (`Maple Court`, `Cedar Heights`, `Oak Vista`).
  - Impossible budget (`<= ₹20 lakh`) returned 0 rows.
  - `save_conversation_turn` atomically persisted conversation & messages and rejected cross-session conversation access.
  - `create_visit_booking` enforced idempotency replay, `IDEMPOTENCY_CONFLICT`, and concurrent same-slot double-booking rejection (`SLOT_ALREADY_BOOKED`).
  - Session isolation verified across independent demo sessions.
  - `update_booking_status` (`confirmed -> cancelled`) recorded `booking_events` audit rows and released the slot for reuse.
  - Unavailable listing booking rejected.

## Phase 2 — App Shell, Anonymous Session & Database Services (PASSED)
- Implemented `lib/db/server.ts`, `lib/session/cookie.ts`, `lib/session/session.ts`, `lib/http/api.ts`, and `app/api/session/route.ts`.
- Direct `/` buyer entry and `/broker` route with zero login/signup/onboarding screens; transparent HttpOnly SHA-256-hashed anonymous demo session cookie.

## Phase 3 — Buyer Discovery, Listings & Manual Filters (PASSED)
- Implemented `lib/domain/preferences.ts`, `lib/domain/search.ts`, `app/api/listings/route.ts`, `app/api/listings/[id]/route.ts`, `app/api/preferences/route.ts`, `components/properties/ManualFilters.tsx`, `components/properties/PropertyCard.tsx`, `components/properties/PropertyIllustration.tsx`, and `app/properties/[id]/page.tsx`.
- Unit tests (`tests/unit/preferences.test.ts` — 7/7 passed) verified Indian currency paise conversion, formatting, area/amenity normalization, preference retention, and min ≤ max validation.

## Phase 4 — AI Conversation (PASSED — Gemini Core)
- Implemented `lib/ai/schemas.ts`, `lib/ai/prompts.ts`, `lib/ai/ollama.ts`, `lib/ai/gemini.ts`, `lib/ai/provider.ts`, `app/api/chat/route.ts`, `app/api/conversations/current/route.ts`, and `components/chat/ChatPanel.tsx`.
- Gemini (`gemini-2.5-flash` via `@google/genai`) is now the primary/default AI provider (`AI_PROVIDER=gemini`); Ollama (`qwen2.5:3b`) remains available as an explicit opt-in (`AI_PROVIDER=ollama`).
- Live Gemini `gemini-2.5-flash` 20-question evaluation (`npx tsx tests/ai/eval-qwen.ts`): **19/20 passed**, average latency **2131ms**.
- Live Ollama `qwen2.5:3b` 20-question evaluation: **18/20 passed**, average latency **1059ms**.
- Deterministic replies always render verified DB counts and prices; manual filters remain available as deterministic fallback.

## Phase 5 — Site Visit Booking (PASSED)
- Implemented `lib/domain/bookings.ts`, `app/api/listings/[id]/slots/route.ts`, `app/api/bookings/route.ts`, `components/booking/BookingModal.tsx`, and `components/booking/MyVisitsPanel.tsx`.
- Future IST slot selection, explicit confirmation form, server-generated `HM-XXXXXXXX` reference, idempotency key, and conflict handling.

## Phase 6 — Broker Dashboard (PASSED)
- Implemented `lib/domain/metrics.ts`, `app/api/broker/dashboard/route.ts`, `app/api/broker/bookings/[id]/route.ts`, `components/broker/BrokerDashboardClient.tsx`, and `app/broker/page.tsx`.
- Displays KPI counts, searchable/filterable appointments, saved buyer preference snapshots, `Complete` / `Cancel` status transitions, and read-only inventory overview.

## Phase 7 — Polish, Testing & QA (PASSED)
- `npm run typecheck`: passed (0 errors)
- `npm run lint`: passed (0 warnings/errors)
- `npm test`: passed (**15/15** — 7 unit + 8 live DB integration tests)
- `npm run build`: passed (Next.js 15.5.31 production build)
- `npm run test:e2e`: passed (**1/1** Playwright Chromium E2E covering no-login `/` load, Thane 2 BHK `<= ₹1.2 Cr` + parking filter, booking confirmation, same-browser `/broker` persistence, reload persistence, cancellation, and cross-browser session isolation)
