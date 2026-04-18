# FX Terminal

AI-powered forex chart analyser grounded in pro price-action playbooks. Built with React, Supabase Edge Functions, and Google Gemini.

---

## Features

- **Chart Analysis** — Upload screenshots, get bias, confidence, market structure, key levels, trade setups, confluences, and warnings
- **AI Grounded in Three Playbooks:**
  - Lowkey Forex Trader (Advanced Price Action)
  - WhiteCollar Forex Academy (Supply/Demand + EMA)
  - TradeLikeVU 4O Rule (Liquidity + Structure)
- **Analysis History** — Search and filter past analyses
- **Trading Journal** — Log trades linked to chart analyses, track P&L and win rate
- **Auth** — Google OAuth + Email fallback via Supabase

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18 + TypeScript + Vite + Shadcn/UI + Tailwind |
| State | Zustand (persisted to sessionStorage) |
| Backend | Supabase Edge Functions (Deno) |
| AI | Google Gemini 2.5 Flash via Lovable Cloud Gateway |
| Database | Supabase (Postgres) |
| Auth | Supabase Auth |

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm or bun
- Supabase account (free tier works)
- Lovable Cloud account or Gemini API key

### Environment Variables

Create a `.env` file at the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
LOVABLE_API_KEY=your-lovable-or-gemini-api-key
```

### Install & Run

```bash
npm install
npm run dev
```

App runs on `http://localhost:5173`

### Build for Production

```bash
npm run build
```

Output goes to `dist/`

---

## Database Setup

Run this SQL in your Supabase SQL Editor:

```sql
-- chart_analyses table
create table if not exists chart_analyses (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  pair text not null,
  timeframe text not null,
  notes text,
  bias text,
  confidence numeric,
  analysis jsonb,
  created_at timestamptz default now()
);

alter table chart_analyses enable row level security;

create policy "Users see own analyses"
  on chart_analyses for all
  using (auth.uid() = user_id);

-- journal_entries table
create table if not exists journal_entries (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  analysis_id uuid references chart_analyses(id),
  pair text not null,
  direction text not null,
  entry_price numeric not null,
  exit_price numeric,
  position_size numeric not null,
  outcome text,
  pnl numeric,
  created_at timestamptz default now()
);

alter table journal_entries enable row level security;

create policy "Users see own journal entries"
  on journal_entries for all
  using (auth.uid() = user_id);
```

---

## Project Structure

```
fx-terminal/
├── src/
│   ├── components/       # Shadcn UI components
│   ├── contexts/         # AuthContext
│   ├── integrations/     # Supabase client
│   ├── lib/
│   │   ├── schema.ts     # Zod validation
│   │   └── apiClient.ts   # Analysis API + retry logic
│   ├── pages/
│   │   ├── Analyze.tsx   # Main chart analysis page
│   │   ├── History.tsx    # Past analyses archive
│   │   ├── Journal.tsx    # Trade logging
│   │   ├── Dashboard.tsx # Stats overview
│   │   ├── Auth.tsx       # Login/signup
│   │   └── Landing.tsx   # Marketing page
│   ├── stores/
│   │   └── analysisStore.ts  # Zustand store
│   ├── App.tsx
│   ├── index.css         # Tailwind + terminal theme
│   └── main.tsx
├── supabase/
│   └── functions/
│       └── analyze-chart/
│           └── index.ts   # Edge function: AI chart analysis
├── package.json
├── vite.config.ts
└── tailwind.config.js
```

---

## Resilience Features

| Problem | Solution |
|---------|----------|
| Transient network loss | Retry with backoff (500ms → 1.5s → 3s) |
| Invalid AI output | Zod schema validation → toast on failure |
| Auth session expiry | Listener setup before getSession() |
| Page refresh mid-analysis | Zustand persists input + result to sessionStorage |
| DB write failure | Wrapped in try/catch; analysis still shown on success |

---

## Deploy

### Frontend
```bash
npm run build
# Deploy dist/ to Vercel, Netlify, Cloudflare Pages, etc.
```

### Edge Function
Deploy via Supabase CLI:
```bash
supabase functions deploy analyze-chart
```

---

*Built by Houdinnie — Zimbabwean CS student, forex trader, and follower of Christ.*