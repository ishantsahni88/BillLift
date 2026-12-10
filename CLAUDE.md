# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**BillionaireSwipe** — a swipe-based Ghana bill-clearing web app modeled after Tinder's UX. Users post bills (school fees, electricity, rent, medical, etc.) with evidence; donors swipe right to help or left to pass. Admins verify/approve bills. Contributions tracked via localStorage; bills persisted in Neon PostgreSQL (`.data/bills.json` is the local dev fallback).

## Tech Stack

- **Framework:** Next.js 14 (App Router) + React 18
- **Language:** TypeScript
- **Styling:** Tailwind CSS (Bill Swipe design system - light theme: background #F7F5F2, primary #1F5F5B, pay #2E7D5B, pass #6B7280, warning #D97706, error #B42318)
- **Linting:** ESLint (`next/core-web-vitals`) via `next lint`
- **Formatting:** Prettier (no semicolons, single quotes, trailing commas es5)

## Commands

```bash
npm run dev        # Start dev server at http://localhost:3000
npm run build      # Production build
npm run start      # Start production server at http://localhost:3000
npm run lint       # Run ESLint
npm run format     # Run Prettier on all files
npm run format:check # Check Prettier formatting
```

## Project Structure

```
app/
  layout.tsx       # Root layout, metadata, PWA tags
  page.tsx         # Home page - swipe deck + search + filters + grid/swipe toggle
  globals.css      # Tailwind directives + base styles
  matches/         # User's contribution history
    page.tsx
  pay/[id]/        # Bill payment page (client contribution recording)
    page.tsx
  post/            # Bill posting form with evidence upload
    page.tsx
  admin/           # Admin dashboard - approve/reject bills, view evidence
    page.tsx
  api/bills/route.ts      # GET approved bills, POST create bill
  api/bills/[id]/route.ts # GET bill, PATCH status/payment, DELETE
  api/upload/route.ts     # POST file upload -> public/uploads/evidence/
components/
  SwipeCard.tsx    # Drag-to-swipe card with HELP/PASS badges + exit animation
  SwipeDeck.tsx    # 3-card stacked deck, swipe persistence, ClearedCelebration trigger
  ClearedCelebration.tsx  # Modal celebration when bill reaches 0 remaining
  OnboardingOverlay.tsx   # First-run welcome splash via localStorage
lib/
  store.ts         # Server-side JSON file operations (read/write/update/delete bills)
  storage.ts       # localStorage helpers (contributions, swiped bill ids)
  types.ts         # Bill, BillInput, BillStatus types
  utils.ts         # formatMoney, progressPercent, maskPhone, normalizeCanadaPhone
.data/bills.json   # Seed data: bills persisted as JSON (gitignored)
public/
  manifest.json    # PWA manifest
  icons/           # PWA icons
  uploads/evidence/ # Uploaded evidence files (gitignored)
vercel.json        # Vercel deployment config
```

- Path alias: `@/*` → repo root (e.g. `@/components/...`, `@/lib/...`)

## Architecture Notes

- `app/` uses Next.js App Router file conventions (route segments per folder).
- Server components stay default; interactive components requiring state/handlers must start with `'use client'` and live in `components/`.
- `layout.tsx` is a Server Component; `OnboardingOverlay` is the client component handling first-run localStorage logic.
- `SwipeDeck` is a Client Component holding deck state (`useState` over `Bill[]`). Exposes `onHelp`/`onPass` callbacks.
- Swipe flow: drag right = help (donate), drag left = pass. Click bottom buttons in card.
- Persistence: bills in `.data/bills.json` (server); contributions + swipes in localStorage (client).
- `recordPayment` API increments `amountPaid` and flips status to `paid` when cleared.
- `getSwipedBillIds()` filters already-swiped bills out of the deck.
- Test bills (`isTest: true`) are hidden from approved-bills listing.

## MVP Status

- Core swipe UX (help/pass, celebration on clear) ✅
- Bill posting with evidence upload ✅
- Admin approve/reject dashboard ✅
- User contribution history (/matches) ✅
- Payment recording (/pay/[id]) ✅
- Search + bill type filters + grid/swipe toggle ✅
- First-run onboarding splash ✅
- PWA manifest + icons ✅
- Durable persistence ✅ (local JSON file for demo; needs hosted DB for production on Vercel)

## Known Limitations

- File-based storage (`.data/bills.json`, `public/uploads/evidence/`) does not persist across serverless invocations on Vercel. Production deploy requires a hosted database via Vercel Marketplace (Neon/Supabase/Upstash).
- No real payment provider integration yet (amounts recorded manually via API).
- Admin auth uses server-side cookie (`swipedebt_admin`) set via `ADMIN_PASSWORD` env var (`app/api/admin/auth/route.ts`). No hardcoded fallback.
