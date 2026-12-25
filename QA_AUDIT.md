# HomeMatch — Phase 1 QA & Engineering Audit

**Date:** 2026-12-25  
**Scope:** Full-stack audit of HomeMatch (AI Property Advisor) across AI extraction, preference merging, deterministic search, frontend/AI state sync, property details, EMI calculator, booking concurrency, broker dashboard, security, and tests.

---

## 1. Findings

### 1.1 Conversational AI Parsing & Context Merging (Confirmed Bug)
- **Null/empty-array overwrite in `mergePreferences` (`lib/domain/preferences.ts`):**  
  `EXTRACTION_JSON_SCHEMA` and Gemini's `responseSchema` mark `updates` fields as `nullable: true` and `requiredAmenities`/`preferredAmenities` as arrays. When Gemini or Ollama returns `null` for an unmentioned field (e.g., `budgetMaxInr: null`) or `[]` for `requiredAmenities`, `normalizeExtractedUpdates` preserves `null`/`[]`, and `mergePreferences` overwrites the existing preference before deleting `null`/empty keys — silently wiping out prior constraints (such as `budgetMaxInr` or `parking`).
- **No deterministic Indian currency parser fallback (`lib/domain/preferences.ts`):**  
  Indian currency expressions (`lakh`, `lakhs`, `L`, `crore`, `crores`, `Cr`, formatted `₹1,20,00,000`, `increase/decrease budget to X`, `between X and Y`) rely solely on the LLM output without deterministic verification or extraction fallback.
- **No `clearFields` protection vs `reset`:**  
  Removing a single preference vs starting a completely new search needs explicit, tested semantics.

### 1.2 Hard Constraints vs Soft Preferences
- **Missing hard station-distance constraint (`lib/domain/preferences.ts`, `lib/domain/search.ts`):**  
  `PreferencesSchema` only has `nearStation: boolean` (soft ranking). A mandatory constraint like `"within 1 km of a station"` cannot currently filter results deterministically vs `"prefer near the station"` which should rank closer properties first without excluding others.

### 1.3 Frontend & AI Synchronization
- **No "New Conversation" action:** Users cannot start a fresh conversation + clear search preferences while preserving their session bookings.
- **Stale async response race (`components/buyer/BuyerWorkspace.tsx`):** Rapid filter/sort/page/chat actions lack a monotonic request sequence guard, allowing an older response to overwrite newer preferences.
- **Pagination reset:** Need to guarantee `currentPage` resets to `1` on every preference/sort/chat change.

### 1.4 Property Details, Comparison & Loan Calculator
- **Walking-time estimate (`app/properties/[id]/page.tsx`):** States `"Roughly X minutes on foot at 80 m/min"` — should only state the seeded `distance_to_station_m` without fabricated walking-time estimates.
- **EMI calculator validation (`lib/utils/property.ts`):** `loanEstimate` lacks input clamping/validation for negative prices, out-of-range down payments (`<0` or `>100`), negative interest rates, or `years <= 0`.

### 1.5 Security & Rate Limiting
- **Missing rate limiting on AI & booking endpoints (`app/api/chat/route.ts`, `app/api/bookings/route.ts`):** No per-session/IP rate limit (`429`) to protect Gemini quota and booking RPCs from abuse.
- **Session isolation & credentials:** Verified `SUPABASE_SECRET_KEY` and `GEMINI_API_KEY` are server-only, `demo_sessions` uses SHA-256 token hashes in HttpOnly cookies, and `assertSameOrigin` checks `x-forwarded-host ?? host`.

### 1.6 Testing Gaps
- Need expanded unit, domain, and E2E tests covering: multi-turn budget increases/decreases, Indian currency parsing, hard vs soft station distance, New Conversation (preserving bookings), stale response protection, EMI edge cases, booking concurrency/idempotency, broker metrics/isolation, and AI provider 503 fallback.

---

## 2. Implementation Plan

1. **Phase 2:** Fix `mergePreferences` & `normalizeExtractedUpdates` (ignore `null`/omitted fields, only clear via `clearFields` or `reset`, never wipe arrays unless explicitly cleared); add deterministic `parseIndianCurrencyAmount` / `extractBudgetHints` helpers; improve prompt & schema.
2. **Phase 3:** Add `maxStationDistanceM` (hard SQL filter `distance_to_station_m <= maxStationDistanceM`) distinct from `nearStation` (soft ranking).
3. **Phase 4:** Add `POST /api/conversations/reset` + **"New Conversation"** button in `ChatPanel`/`BuyerWorkspace` (clears conversation & preferences, preserves `visit_bookings`); add monotonic request sequence guard in `BuyerWorkspace`.
4. **Phase 5:** Remove walking-time estimate from `app/properties/[id]/page.tsx`; verify comparison & illustrative image labels.
5. **Phase 6:** Harden `loanEstimate` validation/clamping & verify EMI breakdown labels in `PropertyTools.tsx`.
6. **Phases 7–9:** Add sliding-window rate limiter (`lib/http/rate-limit.ts`) on `/api/chat` and `/api/bookings`; verify booking & broker dashboard invariants.
7. **Phases 10–12:** Polish mobile/tablet layout, expand Vitest & Playwright suites, update `README.md`, create `FINAL_QA_REPORT.md`, run full checks, and push to `main`.
