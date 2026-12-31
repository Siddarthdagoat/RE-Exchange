# RExchange

**Live Website:** [https://control-panel-xi-mocha.vercel.app](https://control-panel-xi-mocha.vercel.app)

**GitHub Repository:** [https://github.com/Siddarthdagoat/RE-Exchange](https://github.com/Siddarthdagoat/RE-Exchange)

Campus resource exchange platform connecting students to share books, notes, electronics, skills, and opportunities using reciprocal matching.

## Core Loop

`SHARE → MATCH → CONNECT → EXCHANGE`

## Features

- **Landing Homepage** explaining the Campus Resource Loop and exchange categories
- **Supabase Authentication**: email/password signup with email confirmation, login, password reset (`resetPasswordForEmail`), session persistence across refreshes, and logout
- **User Profiles**: edit display name, offers, and looking-for preferences synced to `public.profiles`
- **Explore Marketplace**: search, category filters, and exchange-type filters (`Exchange`, `Give Away`, `Skill Swap`)
- **Create Listing & Smart Listing Assistant**: structured listing form with an instant **local rule-based keyword parser** to auto-fill fields from plain text (no external LLM key required)
- **Reciprocal Matching Engine**: deterministic token-overlap compatibility scoring (`0–100`) between offers, needs, and categories
- **Exchange Proposals & My Exchanges**: persistent `public.exchange_requests` workflow (`Pending` → `Accepted` / `Declined` → `Completed`) scoped to sender and receiver via Row Level Security

## Tech Stack

- React 19 + Vite 8
- Tailwind CSS v4
- Lucide React icons
- Supabase (Auth + Postgres with RLS)
- Vercel (hosting & SPA routing via `vercel.json`)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your active Supabase project credentials (never commit `.env`):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
   Where to find them: **Supabase Dashboard → Project Settings → API** (copy the Project URL and the `publishable` / legacy `anon` public key — **never** use `service_role` in frontend code).
3. Run the database schema & idempotent migration:
   - Open **Supabase Dashboard → SQL Editor**
   - Paste and execute [`supabase-schema.sql`](./supabase-schema.sql)
   - This creates (or safely upgrades) `public.profiles`, `public.listings`, and `public.exchange_requests` with foreign keys, indexes, `updated_at` triggers, and strict Row Level Security policies.
4. Start the development server:
   ```bash
   npm run dev
   ```

## Authentication Settings in Supabase

In **Supabase Dashboard → Authentication → URL Configuration**, add:
- Site URL: `https://control-panel-xi-mocha.vercel.app`
- Redirect URLs: `https://control-panel-xi-mocha.vercel.app/login` (and `http://localhost:5173/login` for local dev)

## AI Integration Note

Listing auto-fill (`src/components/CreateListingPage.jsx`) and reciprocal matching (`src/utils/matching.js`) run **locally and deterministically** using rule-based parsing and keyword overlap — no external LLM API is called and no API keys are exposed in the frontend bundle. To upgrade to a live LLM provider later, call the provider strictly from a server-side API route (e.g., a Vercel Serverless Function under `api/`).

## Scripts

- `npm run dev` — Start local Vite dev server
- `npm run build` — Build production bundle into `dist/`
- `npm run preview` — Preview production build locally
- `npm run lint` — Run Oxlint

## Deployment (Vercel)

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- Required Environment Variables on Vercel (`Production` / `Preview`):
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
