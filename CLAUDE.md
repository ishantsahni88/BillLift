# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Billionaire-Swipe** — a swipe-based dating/discovery web app modeled after Tinder's UX.

## Tech Stack

- **Framework:** Next.js 14 (App Router) + React 18
- **Language:** TypeScript
- **Styling:** Tailwind CSS (dark theme, gradient backgrounds)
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
  layout.tsx       # Root layout with metadata (Server Component)
  page.tsx         # Home page (Client Component with SwipeDeck)
  globals.css     # Tailwind directives + base styles
  matches/
    page.tsx       # /matches page
components/
  SwipeCard.tsx    # Full-card swipe component with emoji photo + gradient bg
  SwipeDeck.tsx    # 3-card stacked deck with drag-to-swipe + action buttons
lib/
  types.ts         # Profile interface (added photo + gradient fields)
  data/
    profiles.ts    # Seed data with emojis + Tailwind gradient strings
```

- Path alias: `@/*` → repo root (e.g. `@/components/...`, `@/lib/...`)

## Architecture Notes

- `app/` uses Next.js App Router file conventions (route segments per folder).
- Server components stay default; interactive components requiring state/handlers must start with `'use client'` and live in `components/`.
- `SwipeDeck` is a Client Component holding deck state (`useState` over `Profile[]`). It exposes `onMatch(profile)` callback on right-swipe.
- Swipe flow: drag right = like, drag left = pass. Also click bottom buttons (✕ / ♥). On like, `onMatch(profile)` fires.

## UI Redesign (Tinder-style)

| Component | Changes |
|-----------|---------|
| `SwipeCard` | Full-card gradient background per profile (Tailwind gradient strings), emoji "photo", dark overlay gradient, bottom info drawer, LIKE/NOPE badges animate in during drag with degree rotation |
| `SwipeDeck` | Stacked 3-card depth with scale+opacity falloff, bottom action buttons, pointer-gesture drag on card |
| `Profile` type | Added `photo` (emoji) and `gradient` (Tailwind gradient string) fields |
| `profiles.ts` | Updated 3 profiles with unique emojis + gradients (`from-amber-600 via-orange-600 to-rose-700`, etc.) |

Key decisions:
- Dark theme is intentional (e.g., `bg-primary` background).
- Gradient colors are defined in `tailwind.config.ts` (`primary: #0F172A`, `accent: #10B981`, `gold: #F59E0B`).
- Drag threshold = 100px; rotation = `dragX / 12` degrees; badge opacity proportional to drag distance.

## Current State

Pre-scaffold MVP with hardcoded profiles and Tinder-style swipe interaction. No backend, no persistence, no tests yet. The deck shows 3 profiles stacked; swiping the top card removes it and reveals the next.