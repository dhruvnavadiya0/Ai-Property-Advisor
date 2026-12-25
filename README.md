# HomeMatch — AI Property Advisor (Oakline Realty Demo)

An AI-assisted property discovery and site-visit booking application for a fictional real-estate brokerage (**Oakline Realty**). Buyers describe requirements conversationally (area, budget, BHK, property type, amenities), retrieve verified matching listings from PostgreSQL (**1,026 fictional properties** across Mumbai, Navi Mumbai, Thane, Mulund, and Dombivli with architectural photos), compare homes side-by-side, and confirm a site visit. Brokers can manage appointments directly in the demo dashboard.

**No login, registration, onboarding, or role-selection screens.** Opening `/` launches directly into the buyer experience; **Broker Dashboard** (`/broker`) is accessible from the header.

## Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React
- **Database:** Independent hosted Supabase PostgreSQL (`@supabase/supabase-js` server-only)
- **Primary AI:** Google Gemini (`gemini-2.5-flash` via `@google/genai` structured outputs)
- **Optional Local AI:** Ollama (`qwen2.5:3b`) when `AI_PROVIDER=ollama`
- **Validation & Testing:** Zod, Vitest (unit + live DB contract tests), Playwright E2E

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

## Limitations

All inventory, photos, and bookings are fictional demonstration data. No real property portals, SMS/email notifications, payments, live maps, or external calendar integrations. Anonymous demo sessions are isolated per browser via an HttpOnly cookie; buyer and broker tabs in the same browser share the session.
