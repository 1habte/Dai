# Runnr

**On-Demand Errands & Delivery**

On-demand errand and open-market procurement platform for Addis Ababa. Unlike catalog delivery apps, Runnr runners source anything — an unlisted book, out-of-stock medication, a printed and bound document, a shined pair of shoes — from the open market, not just partner stores.

## Monorepo layout

```
apps/
  backend/    NestJS API — auth, errands, escrow, runners, live tracking (Socket.io)
  customer/   Customer mobile app (Expo / React Native + expo-router)
  runner/     Runner (deliverer) mobile app (Expo / React Native)
  admin/      Dispatch & ops dashboard (Next.js)
packages/
  types/      Shared TypeScript domain types used by all four apps
```

## Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com) project (free tier is fine) — provides Postgres, phone-OTP auth, and storage
- Docker (for local Redis only — Postgres now lives on Supabase)

## First-time setup

1. Create a Supabase project, then from **Project Settings**:
   - **API**: copy the Project URL, `anon` public key, and `service_role` key
   - **Database → Connection string (URI)**: use the **Session pooler** string (port 5432), not the direct `db.<ref>.supabase.co` host — that one's IPv6-only and fails on most local networks
   - **Authentication → Providers**: enable **Phone**
   - **Authentication → Hooks**: enable the **Send SMS hook**, pointed at the `send-sms-hook` Edge Function (see below) — this routes OTP delivery through AfroMessage instead of Supabase's built-in providers
2. Install and configure:

```bash
npm install
npm run build:types

cp apps/backend/.env.example apps/backend/.env
cp apps/customer/.env.example apps/customer/.env
# fill in the Supabase values from step 1 in both files

docker compose up -d          # Redis only
cd apps/backend
npx prisma migrate dev --name init
```

## Running things

```bash
npm run dev:backend     # NestJS API on :3000
npm run dev:admin       # Next.js dashboard on :3000 (set a different port if running alongside backend)
npm run dev:customer    # Expo dev server — scan the QR with Expo Go, or press a/i for a simulator
npm run dev:runner      # same, for the runner app
```

## Auth

Phone-OTP via Supabase Auth. Flow: `apps/customer/app/welcome.tsx` → `app/phone.tsx` (enter phone, calls `supabase.auth.signInWithOtp`) → `app/verify.tsx` (enter code, calls `supabase.auth.verifyOtp`) → session persists via `@react-native-async-storage/async-storage` and the app redirects into the protected `(app)` route group (`app/_layout.tsx` uses expo-router's `Stack.Protected`).

On the backend, `SupabaseAuthGuard` (`apps/backend/src/auth`) verifies the bearer token on every protected request via Supabase's admin client, then `UsersService.ensureProfile` upserts a matching row into our own `User` table on first login — `User.id` is always the Supabase `auth.users.id`, so the two never drift. `GET /auth/me` is the simplest endpoint to hit to confirm the whole loop works.

**SMS delivery**: `apps/backend/supabase/functions/send-sms-hook` is a Deno Edge Function that Supabase Auth calls whenever it needs to send an OTP. It verifies the request came from Supabase (via the `standardwebhooks` signature, `SEND_SMS_HOOK_SECRET`) then sends the code through AfroMessage's `/api/send` endpoint using `AFROMESSAGE_API_TOKEN`. Both secrets are set on the function itself via `npx supabase secrets set` (from `apps/backend`), not in `.env` — `.env`'s copies are just for reference/rotation. Redeploy after editing it: `npx supabase functions deploy send-sms-hook --no-verify-jwt`.

## Domain model

See [`packages/types/src`](packages/types/src) for the shared contract:

- **`errand.ts`** — the seven errand shapes (custom procurement, forgotten essentials, parcel transport, document service, queue holding, service drop-off, multi-stop) and their status lifecycle
- **`escrow.ts`** — Telebirr/Chapa-backed escrow hold → release flow
- **`tracking.ts`** — Socket.io event payloads shared between the backend and both mobile apps
- **`user.ts`** — customer/runner/admin/dispatcher roles

The Prisma schema at [`apps/backend/prisma/schema.prisma`](apps/backend/prisma/schema.prisma) mirrors these types as relational tables.

## What's stubbed vs. real

- **Escrow (`apps/backend/src/escrow`)** — Chapa API calls are `TODO`s; the hold/release state machine and DB writes are real.
- **Payments** — no Telebirr/Chapa secret keys are wired in; add them to `apps/backend/.env`.
- **Runner matching (`apps/backend/src/runners`)** — naive in-memory nearest-runner stub; fine for the first cohort of runners, replace with a geo query once fleet size grows.
- **Authorization** — every authenticated user can hit every errand endpoint (assign/status included); there's no role check yet distinguishing customer/runner/admin/dispatcher. Fine for now, needs fixing before real runners and customers share the same API.
- **Runner app** — still just the single branded landing screen from the initial scaffold; hasn't gotten the auth treatment yet.
- **Customer app UI** — welcome, phone/OTP login, home, and wallet screens exist and are wired to real auth. Request creation, order tracking, and handoff screens (designed in the canvas prototype) haven't been built into the real app yet.
