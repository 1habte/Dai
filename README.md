# Meliktegna (መልእክተኛ)

**የእርስዎ ታማኝ መልእክተኛ — Your Trusted Envoy**

On-demand errand and open-market procurement platform for Addis Ababa. Unlike catalog delivery apps, Meliktegna runners source anything — an unlisted book, out-of-stock medication, a printed and bound document, a shined pair of shoes — from the open market, not just partner stores.

## Monorepo layout

```
apps/
  backend/    NestJS API — errands, escrow, runners, live tracking (Socket.io)
  customer/   Customer mobile app (Expo / React Native)
  runner/     Runner (deliverer) mobile app (Expo / React Native)
  admin/      Dispatch & ops dashboard (Next.js)
packages/
  types/      Shared TypeScript domain types used by all four apps
```

## Prerequisites

- Node.js 20+
- Docker (for local Postgres + Redis)

## First-time setup

```bash
npm install
npm run build:types

# copy env template and fill in secrets (Chapa, R2, Mapbox, FCM)
cp apps/backend/.env.example apps/backend/.env

docker compose up -d          # Postgres + Redis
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
- **Mobile app UI** — both Expo apps currently show a single branded landing screen only. Navigation (expo-router vs React Navigation) hasn't been chosen yet — decide that before building out the screens from the earlier mockups (order tracking, wallet, categories, etc.).
