# HomeMatch — Final QA & Verification Report

**Date:** 2026-12-25  
**Target:** HomeMatch AI Property Advisor (`https://ai-property-advisor.vercel.app/` / `main` branch)

---

## 1. Summary of Upgrades Implemented

1. **Conversational Search & Currency Parsing Fix (`lib/domain/preferences.ts`, `lib/ai/provider.ts`, `lib/ai/prompts.ts`, `lib/ai/schemas.ts`):**
   - Fixed `mergePreferences` and `normalizeExtractedUpdates` so `null` and empty `[]` fields emitted by LLMs never overwrite prior search criteria.
   - Added deterministic `parseIndianCurrencyAmount` and `extractDeterministicConstraints` supporting `lakh`, `lakhs`, `L`, `crore`, `crores`, `Cr`, `₹1,20,00,000`, increases/decreases, ranges, and hard station distances.
   - Verified the reported 2-turn reproduction (`"I need a 2 BHK in Thane under 1.2 crore with parking."` -> `"Prefer near station, increase budget to 1.4 crore."`) now updates `budgetMaxInr` to `14000000` while retaining `area: 'Thane'`, `bhk: 2`, `requiredAmenities: ['parking']`, and adding `nearStation: true`.
2. **Hard vs Soft Station Filtering (`lib/domain/search.ts`, `app/api/listings/route.ts`, `components/properties/ManualFilters.tsx`):**
   - Added `maxStationDistanceM` (hard SQL filter `distance_to_station_m <= maxStationDistanceM`) distinct from `nearStation` (soft ranking).
3. **Frontend & AI State Synchronization (`components/buyer/BuyerWorkspace.tsx`, `components/chat/ChatPanel.tsx`, `app/api/conversations/reset/route.ts`, `lib/domain/conversations.ts`):**
   - Added monotonic `requestSeqRef` stale-response guard across filter, sort, pagination, and chat requests.
   - Added **New** conversation button (`POST /api/conversations/reset`) that clears messages and search preferences while preserving `visit_bookings`.
4. **Property Details & EMI Calculator (`app/properties/[id]/page.tsx`, `lib/utils/property.ts`, `components/properties/PropertyTools.tsx`):**
   - Removed estimated walking-time math from property details, displaying only grounded seeded `distance_to_station_m`.
   - Hardened `loanEstimate` with input clamping (`price >= 0`, `deposit 0–100%`, `rate 0–40%`, `years 1–40`) and added `loanRepayment` breakdown.
5. **Security & Rate Limiting (`lib/http/rate-limit.ts`, `app/api/chat/route.ts`, `app/api/bookings/route.ts`):**
   - Added per-client sliding-window rate limiting (`429 RATE_LIMITED` with `Retry-After`) on AI chat (20 req/min) and booking creation (15 req/min).

---

## 2. Executed Test & Build Results

| Check | Command | Result | Scope / Notes |
|---|---|---|---|
| TypeScript | `npm run typecheck` | **Passed** (0 errors) | Full codebase |
| ESLint | `npm run lint` | **Passed** (0 warnings/errors) | Next.js + TypeScript rules |
| Unit Tests | `npm test` (`tests/unit/preferences.test.ts`, `tests/unit/property.test.ts`) | **Passed** (13/13) | Currency parsing, budget increase/decrease/range, hard vs soft station, null-safe merge, rate limiting, EMI edge cases, comparison math, photo selection |
| Live DB Contract Tests | `npm test` (`tests/db/phase1.test.ts`) | **Passed** (8/8) | Hosted Supabase: 1,026 listings, Thane 2 BHK `<= ₹1.2 Cr` + parking exact 3 matches, zero-result impossible budget, atomic chat turn, idempotency replay/conflict, concurrent double-booking rejection, session isolation, cancellation slot release |
| Production Build | `npm run build` | **Passed** | Next.js 15.5.31, 12 routes compiled |
| Playwright E2E | `npm run test:e2e` (`tests/e2e/homematch.spec.ts`) | **Passed** (1/1, 24.5s) | No-login `/`, filter Thane 2 BHK `<= ₹1.2 Cr` + parking, side-by-side 2-property comparison, booking confirmation popup (`HM-...`), `/broker` persistence + reload + cancellation, mocked 503 AI fallback, New Conversation preserving bookings, cross-browser session isolation |
| Live Gemini 2-Turn Repro | `npx tsx` (`extractPreferencesWithAi`) | **Passed** | Turn 1 (`₹1.2 Cr`) -> Turn 2 (`₹1.4 Cr` + `nearStation: true` + `Thane` + `2 BHK` + `parking`) |

---

## 3. Known Limitations & Unresolved Items

- **Fictional Data:** All 1,026 properties, photos, visitor labels, and appointments are fictional demo records.
- **In-Memory Rate Limiter:** `lib/http/rate-limit.ts` uses per-instance memory; across multiple serverless instances on Vercel it provides per-instance protection rather than a global distributed counter (no paid Redis service added per constraints).
- **Same-Browser Demo Scope:** Anonymous demo sessions are scoped via an HttpOnly cookie per browser; buyer and broker views in the same browser intentionally share the session.
