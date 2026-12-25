# HomeMatch — AI Property Advisor (Oakline Realty Demo)

An AI-assisted property discovery and site-visit booking application for a fictional real-estate brokerage (**Oakline Realty**). Buyers describe requirements conversationally (area, budget, BHK, property type, amenities, station distance), retrieve verified matching listings from PostgreSQL (**1,026 fictional properties** across Mumbai, Navi Mumbai, Thane, Mulund, and Dombivli), compare homes side-by-side, estimate monthly EMIs, and confirm a site visit. Brokers manage appointments directly in the demo dashboard.

**No login, registration, onboarding, or role-selection screens.** Opening `/` launches directly into the buyer experience; **Broker Dashboard** (`/broker`) is accessible from the header.

## Architecture & Logic

- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React
- **Database:** Independent hosted Supabase PostgreSQL (`@supabase/supabase-js` server-only, RLS + `service_role` RPCs)
- **Primary AI:** Google Gemini (`gemini-2.5-flash` via `@google/genai` structured JSON outputs)
- **Optional Local AI:** Ollama (`qwen2.5:3b`) when `AI_PROVIDER=ollama`
- **AI Preference Extraction & Merging:**
  - AI extracts structured `updates` and `clearFields` (`search`, `refine`, `reset`, `book_request`, `clarify`, `unsupported`).
  - Null/empty fields from model outputs never overwrite existing criteria; explicit Indian currency expressions (`lakh`, `lakhs`, `L`, `crore`, `crores`, `Cr`, `₹`) and hard station constraints (`within X km/m of station`) are also parsed deterministically in `lib/domain/preferences.ts`.
- **Deterministic Matching & Ranking:**
  - Hard constraints (`area`, `bhk`, `propertyType`, `budgetMinInr`, `budgetMaxInr`, `requiredAmenities`, `maxStationDistanceM`, `available = true`) run as deterministic PostgreSQL filters.
  - Soft preferences (`nearStation`, `preferredAmenities`) rank matching rows without relaxing hard constraints.
- **Database Schema:** `listings`, `demo_sessions`, `conversations`, `messages`, `visit_slots`, `visit_bookings`, `booking_events` (see `docs/DB_CONTRACT.md`).

## 1. Database Setup

1. Create an independent Supabase project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. In **SQL Editor**, run in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rpcs.sql`
   - `supabase/seed.sql`
3. (Optional) To populate the full 1,026-listing dataset with randomized facilities and 14-day rolling IST slots, configure `.env.local` and run:
   ```powershell
   npx tsx scripts/seed-500.ts
   ```

## 2. Local Development

```powershell
Copy-Item .env.example .env.local
```

Fill in `.env.local` (never commit `.env.local`):

```dotenv
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SECRET_KEY=<your-service-role-key>

AI_PROVIDER=gemini
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_MODEL=gemini-2.5-flash

APP_TIMEZONE=Asia/Kolkata
DEMO_SESSION_TTL_HOURS=24
```

Install dependencies and start:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000` directly (and `http://localhost:3000/broker` in the same browser).

## 3. Deploying to Vercel

1. Push this repository to GitHub (`.env.local` is gitignored).
2. Import the repository in **Vercel**.
3. Add these **Environment Variables** in Vercel Project Settings (Production & Preview):
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `AI_PROVIDER` = `gemini`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` = `gemini-2.5-flash`
   - `APP_TIMEZONE` = `Asia/Kolkata`
   - `DEMO_SESSION_TTL_HOURS` = `24`
4. Deploy. Build command: `npm run build`. No Docker or local Ollama is needed in production.

## 4. Verification Commands

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

## 5. Demo Walkthrough

1. Open `/` — listings and AI advisor load immediately with no login wall.
2. Enter `"I need a 2 BHK in Thane under 1.2 crore with parking."` -> returns exact 3 matches (`Maple Court`, `Cedar Heights`, `Oak Vista`).
3. Follow up with `"Prefer near station, increase budget to 1.4 crore."` -> updates max budget to ₹1.4 Cr while keeping Thane, 2 BHK, and parking.
4. Compare properties side-by-side or open a property detail page to view INR/sq.ft and illustrative EMI estimates.
5. Click **Book Visit**, choose a future IST slot, and confirm -> shows **Booking Confirmed!** with a persisted `HM-XXXXXXXX` reference.
6. Open **Broker Dashboard** (`/broker`) from the header to view KPIs, regional portfolio distribution, upcoming schedule, and complete/cancel actions.

## Limitations

All inventory, photos, loan calculations, and bookings are fictional demonstration data. No real property portals, SMS/email notifications, payments, live maps, or external calendar integrations. Anonymous demo sessions are isolated per browser via an HttpOnly cookie; buyer and broker tabs in the same browser share the session.
