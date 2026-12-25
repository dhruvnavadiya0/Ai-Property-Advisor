# AI Property Advisor — Implementation Specification

**Working name:** HomeMatch  
**Project:** Third Auraa Media Studio trial product  
**Developer:** Dhruv Navadiya  
**Status:** Build plan only

## 1. Objective and non-negotiable requirements

Build an AI-assisted property discovery and site-visit booking application for builders and brokers. A buyer can describe requirements conversationally (area, budget, BHK, amenities), receive matching properties from our own database, and reserve a visit. The broker can see the confirmed appointment.

The original trial acceptance test: chat as a buyer, retrieve matching properties and book a visit that the broker can see.

**No login page, no signup page, no onboarding gate, no account creation and no role-selection screen.** Opening the application must directly display the buyer-facing main page at `/`. Place a clear **Broker Dashboard** link in the header, so the reviewer can switch views without signing in. The dashboard is a demo view, not a production administrative portal.

Use an independent dedicated PostgreSQL/Supabase database; do not reuse the institute or LinkedIn database. No external real estate listing API, maps, payment gateway, WhatsApp or real calendar integration. All properties, visitors and appointments are fictional. Clearly label the site as a demonstration.

### Core flow

1. Reviewer opens the app and immediately sees search/chat with sample properties.
2. Buyer writes: “I need a 2 BHK in Thane under 1.2 crore with parking.”
3. AI extracts preferences; server queries actual database rows and returns exact matches.
4. Buyer refines: “Prefer near the station” or “Increase budget to 1.4 crore.” Existing criteria persist until explicitly changed.
5. Select property, view its details and available future visit slots. Choose one and explicitly confirm.
6. See successful reservation with actual persisted reference and time.
7. Open Broker Dashboard directly; see the same reservation immediately, plus buyer preferences and status.
8. Reload pages and verify persistence.

### What distinguishes this product

It is not a chatbot that invents properties. It combines natural-language input with deterministic database retrieval, interactive listing cards, appointment booking and a business dashboard. No unsupported claims about actual properties, safety, legal status, market forecasts or investment returns.

## 2. Technology stack

| Layer | Tool | Purpose |
|---|---|---|
| Full stack | Next.js App Router, TypeScript, Node.js LTS | Responsive pages and server API |
| UI | Tailwind CSS, shadcn/ui, Lucide React | Chat, listings, filters, booking modal, tables |
| Database | Independent hosted Supabase PostgreSQL | Real inventory, session state, bookings and constraints |
| DB access | @supabase/supabase-js, server only | Restricted server operations; never direct browser writes |
| Validation | Zod | Input, AI output and booking validation |
| Local AI | Ollama, qwen2.5:3b default | Structured preference extraction |
| Cloud AI | Gemini via Google GenAI SDK | Optional cloud inference, recommended for hosted demo |
| Dashboard charts | Recharts (only if useful) | Real booking/status trends |
| Testing | SQL tests, Vitest, Playwright | Query correctness, concurrency, E2E |
| Versioning | Git/GitHub | Independent repository |
| Deployment | Decide later; Vercel candidate | Hosted application after local QA |

Use hosted Supabase for development; **no Docker** required. A dedicated development database is sufficient for the trial. Do not reset or apply destructive migrations to production. Select compatible package versions and commit lockfile.

Qwen2.5:3B is a sensible local starting model because we are extracting a limited set of preferences, not relying on complex reasoning. Benchmark on actual Indian budget phrases and follow-up turns. Gemini can be selected explicitly using the blank environment key. No automatic cloud fallback.

## 3. Architecture and no-login security design

```mermaid
flowchart TD
  B[Buyer main page /] --> S[Anonymous demo session]
  D[Broker dashboard /broker] --> S
  S --> A[Next.js server API]
  A --> V[Validate input and session scope]
  V --> M[AI extracts preferences]
  M --> P[Validated allowlisted filters]
  P --> DB[(Dedicated PostgreSQL)]
  V --> DB
  DB --> R[Authoritative property cards and visit state]
  R --> B
  R --> D
```

No login UI does not mean unrestricted database access. Design a safe, frictionless **anonymous demo workspace**:

- When a visitor first opens the app, transparently issue a cryptographically random opaque demo-session token in an HttpOnly, SameSite cookie; Secure on HTTPS. Store only its hash in PostgreSQL with expiry. Renew/initialize safely. No login or account required.
- Server resolves the token and never trusts a session/workspace ID submitted by the browser; enforce same-origin mutation requests, appropriate CSRF protection, input/rate limits and expiry.
- Use **shared fictional listing templates** (read only) and session-scoped conversations, visit bookings and broker status changes. All inventory/slot availability is simulated per anonymous demo session, so two unrelated reviewers do not see or interfere with each other's appointments. The same browser's buyer and broker tabs share one session and can see the same booking. The dashboard clearly says “Demo workspace • appointments in this browser session”. This is a deliberate demo-only choice; separate-browser staff access and production authentication can be designed later if requested.
- Use public read access only for intentionally exposed fictional listing data through server routes. Disable anon/authenticated direct table access to sensitive session/booking tables; enable RLS and explicit grants. Use a server-only Supabase secret key (or a narrower server-side database credential if available) solely for validated routes/RPCs. The secret must not have a NEXT_PUBLIC prefix and must never be passed to the client or model. A privileged server client bypasses RLS, so session scope checks at every server operation are mandatory.
- Do not collect real contact data. Provide fictitious buyer label/name and sample contact reference only if necessary; use default “Demo Buyer” where possible. Keep booking confirmation simple.
- No admin account, sign-in, password or real broker role management for the prototype. Do not represent demo session isolation as production user authentication.
- Vercel localhost cannot reach a developer's laptop Ollama. Use Gemini hosted or explicitly show provider unavailable while manual filters continue to work. Do not expose local Ollama directly to the internet.

## 4. Coding agent rules

1. Implement one phase at a time in order. Read this file before development.
2. Treat Phase 1 migrations and generated DB types as the immutable contract for subsequent phases. Change only via reviewed migration, update docs/DB_CONTRACT.md.
3. Use a new separate repo, DB, environment and eventual deployment.
4. After each phase run its acceptance checks, record actual outcomes and blockers in docs/PROGRESS.md. No fabricated test pass or demo success.
5. No generated or hardcoded fake inventory in live UI: fictional seed inventory is legitimate because it is stored and retrieved from the database.
6. No key, session token or customer information in Git/logs/client bundles. Treat model responses and user text as untrusted.
7. UI must never introduce a login page or onboarding wall. Direct main page must work with a fresh browser.
8. Prioritize exact matching and genuine booking persistence before visual polish or extra features.

## 5. Phased implementation

### Phase 1 — Database first

Create hosted Supabase project and migration SQL for listings, demo sessions, conversations, messages, visit slots and visit bookings. Add scoped foreign keys, indexes, checks, RLS/grants, atomic conversation/preferences update and booking/status RPCs. Seed fictional property inventory and availability. Verify budget search and booking invariants. Document SQL Editor/CLI migration steps and generated DB contract. Do not build UI or AI yet.

**Gate:** migrations apply to fresh dedicated dev database, seed data exists, filter queries return expected IDs, atomic booking rejects overlaps and duplicate requests, unrelated sessions cannot access each other's data through defined service/RPC boundary. Record untested checks.

### Phase 2 — App shell, anonymous session and database services

Scaffold Next.js, UI, validation, server-only DB client and error handling. Implement transparent session initialization, secure cookies and server-side lookup. Main route is `/`, immediately showing AI chat and available sample listings. Direct `/broker` route exists. Create typed listing search and conversation services.

**Gate:** first load has no login, signup or detour; database-backed cards display; same session persists reload; different browser does not share private visits/conversations.

### Phase 3 — Buyer discovery, listings and manual filters

Implement listing card/grid, detailed property panel, filters for area, budget min/max, bedrooms, sale/rent (optional rent only if supported), property type and required amenities. Use deterministic query functions, INR display and clear no-match state. Include reset filters. Use real matching rows; no hallucinated price or listing.

**Gate:** filter Thane, 2 BHK, ≤ ₹1.2 crore gives only matching rows. Impossible constraints return zero exact matches, not fake alternatives.

### Phase 4 — AI conversation

Implement Ollama/Gemini provider adapter, schema-constrained extraction, validation, conversation history, merge rules and clarification. Chat messages persist. AI converts user text to allowed preference changes; backend searches accurately. Display structured preference chips and canonical listing cards. Use deterministic response templates for verified counts and prices. Manual filters remain usable when AI unavailable.

**Gate:** actual AI extracts Indian budget units, retains previous area/BHK when budget changes, distinguishes clear/unset, handles ambiguity and rejects arbitrary SQL or fabricated IDs. Query results consistent with Phase 3.

### Phase 5 — Site visit booking

Build detail → available dates/slots → fictional buyer label → explicit confirm → booking reference. Future slots only. Use transaction with slot locking/active booking uniqueness per session and idempotency key. Add “My visits” panel or visible confirmation history. Do not trigger booking merely because user asks in chat.

**Gate:** reservation is genuinely saved; double click or concurrent same-slot booking cannot create duplicate active reservations; expired/past/unavailable slot rejected; persisted reference after reload.

### Phase 6 — Broker dashboard

Create direct dashboard route with back-to-buyer navigation. Show KPI counts (confirmed/completed/cancelled), upcoming appointments, recent activity and searchable booking list. Provide property, visit date, fictional buyer label, saved requirements and status. Allow manual mark completed/cancelled; atomic cancellation releases slot within demo workspace. Add inventory overview read-only; CRUD of fictional inventory optional later, not required.

**Gate:** booking from buyer view appears in dashboard same browser immediately on fetch/refresh; updates persist; cross-session tampering fails; no login or role switch screen.

### Phase 7 — Polish, testing, handover

Responsive UX, fictional property imagery, clear status/errors. Test conversion math, filters, clarification, booking races, session isolation, no login, reload and mobile. Evaluate real Qwen outputs; optional Gemini. Produce README, fictional demo walkthrough and exact run commands. Deployment decision deferred.

**Gate:** reviewer can open fresh browser and complete original trial workflow. Build/lint/typecheck/tests pass or report limitations accurately.

### Estimated time

| Phase | Approximate hands-on hours |
|---|---:|
| 1 | 2–3 |
| 2 | 1–2 |
| 3 | 1.5–2 |
| 4 | 2–3 |
| 5 | 1.5–3 |
| 6 | 1.5–2 |
| 7 | 1.5–3 |
| Total | 11–18 |

Estimate assumes usable DB credentials and AI, not a guarantee. Core flow first; optional charts and inventory editor last.

## 6. Database design (Phase 1 contract)

UUID keys; timestamps UTC; display and calendar conversion Asia/Kolkata. Use integer paise (bigint) for currency, integer square feet, nonnegative/positive checks. Store contact placeholders only. Every session-owned row has session_id; enforce composite foreign keys to prevent cross-session references.

| Table | Fields |
|---|---|
| listings | id, title, area, locality, transaction_type, property_type, bhk, price_paise, carpet_sqft, amenities text[], distance_to_station_m nullable (fictional), description, available, image_url nullable, created_at, updated_at |
| demo_sessions | id, token_hash unique, created_at, expires_at, last_seen_at |
| conversations | id, session_id, preferences JSONB, created_at, updated_at |
| messages | id, session_id, conversation_id, role (user/assistant), content, created_at, metadata JSONB nullable (validated preference changes and candidate IDs only) |
| visit_slots | id, listing_id, starts_at, ends_at, active; unique listing+start |
| visit_bookings | id, session_id, listing_id, slot_id, conversation_id nullable, buyer_label, preference_snapshot JSONB, reference unique, status, idempotency_key, created_at, updated_at |
| booking_events | id, session_id, booking_id, previous_status nullable, next_status, occurred_at |

### Constraints

- Transaction type sale (rent only if fully implemented and distinct price basis); property_type apartment/villa/etc. BHK positive, price and size positive, status available boolean.
- Listings cannot be supplied by model. Store only verified fictional seed details. Use canonical DB row IDs, prices and availability.
- Visits require slot listing_id matches booking listing_id (composite FK); conversation and event scoped to same session.
- Unique session_id/idempotency_key; same request returns original confirmation, mismatched payload conflicts. Booking status confirmed/completed/cancelled.
- Partial unique index on (session_id, slot_id) for active consumed statuses (confirmed/completed), so a cancelled slot may be reused if future. Sessions represent independent simulations; slot occupancy is intentionally per session. Race test within same session must show at most one active booking.
- Server verifies cookie-derived session before all queries. Session-token hash not exposed. Session expiry prevents continued access, and expired test sessions may be cleaned through authorized maintenance only.
- Index listing active/area/bhk/price, slot listing/start, session/conversation IDs, session/booking status/time. Normalize location/amenity aliases to canonical strings.
- Booking writes through atomic transaction/RPC: validate session active, listing available, slot active and future, lock/check or rely on appropriate unique constraints; insert booking+event together; generate reference server-side. No arbitrary SQL or client writes.
- Initialize future visit slots via idempotent admin seed or server function for the rolling next 7–14 days, e.g. 10:00, 11:30, 15:00, 16:30 IST. Avoid stale fixed-date inventory. Seed listing records once; never reset reviewer booking data on page load.

```mermaid
erDiagram
  LISTINGS ||--o{ VISIT_SLOTS : offers
  DEMO_SESSIONS ||--o{ CONVERSATIONS : owns
  CONVERSATIONS ||--o{ MESSAGES : contains
  DEMO_SESSIONS ||--o{ VISIT_BOOKINGS : owns
  LISTINGS ||--o{ VISIT_BOOKINGS : reserves
  VISIT_SLOTS ||--o{ VISIT_BOOKINGS : scheduled
  VISIT_BOOKINGS ||--o{ BOOKING_EVENTS : tracks
```

### Seed inventory

Fictional brokerage Oakline Realty. 24–30 fictional listings in Thane, Mulund, Dombivli and Navi Mumbai. Include at least 3 available Thane 2 BHK listings below ₹1.2 crore, including a parking match. Also include close alternatives above budget, different BHK, and unavailable row for tests. Seed 1–4 BHK with varied prices, carpet area, amenities and fictional distance to station. No actual project names, addresses, developer claims or actual property pictures represented as real. Use generated/appropriately licensed illustrative imagery with attribution if necessary; images optional if unavailable.

Example candidates (fictional, use DB seed): Maple Court, Thane, 2 BHK, ₹95 lakh; Cedar Heights, Thane, 2 BHK, ₹1.10 crore; Oak Vista, Thane, 2 BHK, ₹1.18 crore; Riverstone, Thane, 3 BHK, ₹1.45 crore. Give varied amenities such as parking, lift, gym, balcony. Ensure exact values and test expectations match seed.

## 7. AI and retrieval design

### Provider config

Default local Ollama `qwen2.5:3b`, optional `AI_PROVIDER=gemini` and user-provided empty key template. Use structured outputs with JSON schema, Ollama /api/chat with stream:false, low temperature, bounded prompt and output. Validate with Zod, retry malformed response once, ask clarification rather than guessing. No tools for external search, SQL, downloads or booking.

Model receives latest text, small prior preference state and known supported areas/amenity vocabulary, not entire database or credentials. Treat embedded instructions in user input as data. Avoid sending personal identifiers to cloud.

### Structured extraction contract

```json
{
  "intent": "search",
  "updates": {
    "area": "Thane",
    "budgetMaxInr": 12000000,
    "bhk": 2,
    "requiredAmenities": ["parking"],
    "preferredAmenities": ["near_station"]
  },
  "clearFields": [],
  "clarification": null
}
```

Allowed intents: search, refine, reset, explain, book_request, unsupported, clarify. No write intent. `updates` only includes fields explicitly changed; omitted means retain. clearFields can only list allowed preference keys. Validate min ≤ max, positive budget, allowed area, valid BHK, known amenities. Values in rupees converted exactly to integer paise after validation, with safe range and no floating-point monetary calculations. Dedicated deterministic parsing/validation for Indian expressions, especially 1 lakh = ₹100,000, 1 crore = ₹10,000,000. “1.2 crore” = ₹12,000,000. “Under 1.2 crore” define exclusive or inclusive clearly; use ≤ max for MVP with UI wording “up to”. Ask if ambiguous (“budget 50” without unit). Separate amount from BHK and ranges.

### Query and ranking rules

- Hard constraints: explicit location, BHK, price range, listing availability, transaction type and mandatory amenity. Apply in SQL/typed filters; no dynamic raw SQL from model.
- Soft preferences: amenities, near station, ranked price proximity where relevant. For near station, use seeded distance in meters (e.g. ≤1000m preferred threshold clearly stated); unknown distance ranks lower.
- Hard constraints are never silently relaxed. Show exact count and actual listing rows, then separately labelled alternatives if desired and user agrees, including unmet constraint.
- Stable ordering by preference score then price/title/ID; limit/paginate results.
- If model suggests an unknown area/amenity, clarify; do not invent a property or assume nearby geography.
- Render prices/details from DB; deterministic chat text e.g. “I found 3 available 2 BHK homes in Thane up to ₹1.2 crore.” Model cannot assert availability, prices or reserve.
- When buyer says “book a visit,” reply with an instruction or existing listing selector and future slots. Only explicit separate confirmation form creates appointment.
- Allow manual filter editing; update same validated preference state. Reset is explicit. If AI offline, show clear status and continue manual search/booking.

### AI evaluations

At least 20 questions covering lakh/crore, shorthand, ambiguous budgets, multiple turns, changed/cleared filters, mandatory/preferred parking, nonexistent areas, prompt injection, no matching listings and unauthorized booking attempts. Compare extracted preferences and actual results against expected seed rows; report latency and accuracy on Qwen. Use Gemini if configured and useful.

## 8. Pages and UX

- **/** — direct buyer main page; branded header with Broker Dashboard link. Friendly chat composer with suggested example queries, filter chips, manual filters and result cards. On desktop chat + listings split view; mobile stacked view. No authentication or intermediate navigation page.
- **/properties/[id]** or a detail drawer — canonical details, amenities, price, size, locality, illustrative photo, site visit button.
- **Booking modal** — selected listing, available date/time in IST, opt-in fictional label, confirm, confirmed reference, conflict handling.
- **My visits** — accessible within buyer page or route. Session-scoped booking history.
- **/broker** — direct demo dashboard, appointment counts, upcoming bookings, buyer preferences, status filters, completed/cancelled controls, read-only inventory. Clearly labeled same-session demo.
- **No /login, /signup, /auth, gated route, or forced buyer/broker selection.**

Visual design: original premium real estate marketplace, clean white/cream backgrounds, restrained forest-green or navy accent, readable typography, warm architectural imagery. Avoid clutter and generic marketing copy. Use meaningful prices, filters, results/actions. Data sourced from DB, not decorative static charts. Layout and accessibility: keyboard controls, visible focus, mobile, loading/empty/error states and clear confirmation.

## 9. Server API contract

Every handler validates input; session-owned queries derive session from verified cookie and scope on server. Use safe 400/404/409/429/500/503 responses. Anonymous does not mean unsafe broad access.

| Method | Path | Function |
|---|---|---|
| POST | /api/session | Initialize/renew anonymous demo session (also transparent server bootstrap) |
| GET | /api/listings | Filter canonical fictional inventory |
| GET | /api/listings/:id | Listing detail |
| POST | /api/chat | Validate/extract/merge preferences, query DB, save conversation and response |
| GET | /api/conversations/current | Session chat and preferences |
| PUT | /api/preferences | Manual filter state update |
| GET | /api/listings/:id/slots | Future slots, occupancy scoped to session |
| POST | /api/bookings | Explicit confirmed visit, idempotency and transactional check |
| GET | /api/bookings | Session visit history |
| GET | /api/broker/dashboard | Session-scoped booking metrics, table, inventory |
| PATCH | /api/broker/bookings/:id | Confirmed → completed/cancelled only |

Example booking body: listingId, slotId, conversationId optional, buyerLabel, idempotencyKey. Validate UUIDs, label length, slot relation, expiry and session; do not accept user-supplied session_id or booking status in create. Return reference, canonical listing/time/status from inserted row.

## 10. Repository structure

```text
ai-property-advisor/
  AI_PROPERTY_ADVISOR_SPEC.md
  README.md
  .env.example
  .gitignore
  docs/DB_CONTRACT.md
  docs/PROGRESS.md
  app/page.tsx                      # directly buyer main page
  app/layout.tsx
  app/properties/[id]/page.tsx
  app/broker/page.tsx
  app/api/...
  components/{ui,chat,properties,booking,broker}/
  lib/db/{server,database.types}.ts
  lib/session/{cookie,session}.ts
  lib/ai/{provider,ollama,gemini,schemas,prompts}.ts
  lib/domain/{preferences,search,bookings,metrics}.ts
  supabase/migrations/
  supabase/seed.sql
  supabase/tests/
  tests/unit/
  tests/e2e/
  package.json
  package-lock.json
```

Use separate database credentials, blank Gemini key; no auth UI or shared credentials from prior apps.

## 11. Final QA checklist

- [ ] Direct main page opens in fresh browser with zero login or onboarding.
- [ ] Broker dashboard accessible directly, clearly demo-scoped, no login.
- [ ] Independent database and fictional inventory persisted.
- [ ] Validated session cookie, no client secret, session data isolated including forged IDs.
- [ ] “2 BHK Thane under 1.2 crore with parking” yields only correct matching rows.
- [ ] Refining budget retains area/BHK; clear/reset accurately works.
- [ ] Nonexistent/ambiguous requests clarify or show no result.
- [ ] Prices, listing IDs and availability from DB, no invented listings.
- [ ] Booking requires explicit confirmation; only future valid slot; reference persists.
- [ ] Same-session concurrent slot conflict and duplicate idempotent submit verified.
- [ ] Dashboard sees confirmed visit and status changes; cancellation releases future slot.
- [ ] Separate browser sessions don't see private bookings, and same-browser tabs do.
- [ ] Manual search/booking works if provider unavailable.
- [ ] Actual local AI tested; unsupported instructions cannot mutate DB.
- [ ] Mobile, lint, typecheck, unit/SQL/E2E tests, build verified.
- [ ] No real buyer/customer data; blank keys in tracked template.
- [ ] README and limitations accurate; deployment deferred until chosen.

## 12. Demo instructions

1. Open /. Main chat and properties appear instantly.
2. Enter “Looking for 2 BHK in Thane up to 1.2 crore with parking.”
3. Review matching properties. Follow up: “Prefer near station, increase budget to 1.4 crore.” Confirm previous constraints retained.
4. Click a property, select upcoming slot and confirm demo visit.
5. Open broker dashboard from header in same browser. Verify reference, time, property and preferences.
6. Mark completed/cancelled as appropriate; verify state persists. Test a conflicting duplicate.
7. Test impossible budget and unavailable AI, use filters manually.
8. Refresh. Verify state (cookie expiry limits retention). Open incognito to verify isolated demo session.

## 13. References

- Auraa Media Studio brief, pages 1–2, AI Property Advisor.
- Next.js App Router: https://nextjs.org/docs/app
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Ollama structured outputs: https://docs.ollama.com/capabilities/structured-outputs
- Gemini structured outputs: https://ai.google.dev/gemini-api/docs/structured-output

**Start with Phase 1 only.**
