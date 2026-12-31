# RExchange

AI-powered campus resource exchange platform where students can share what they have, specify what they need, discover compatible matches, and send exchange requests.

## Core Loop

`SHARE → MATCH → CONNECT → EXCHANGE`

## Tech Stack

- React 19 + Vite
- Tailwind CSS v4
- Lucide React icons
- Supabase (authentication and database)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Supabase project credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
3. Run `supabase-schema.sql` in your Supabase SQL Editor to create the `profiles` and `listings` tables and RLS policies.
4. Start the development server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start local Vite dev server
- `npm run build` — Build production bundle into `dist/`
- `npm run preview` — Preview production build locally
- `npm run lint` — Run Oxlint
