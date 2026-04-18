# FX Terminal — AI Chart Analyser
## Request for Comments (RFC)

---

## 1. Overview

**Project Name:** FX Terminal
**Type:** Web Application (React + Supabase Edge Functions + AI Gateway)
**Core Function:** AI-powered forex chart analysis grounded in price-action playbooks (Lowkey Forex Trader, WhiteCollar Forex Academy, TradeLikeVU 4O)
**Target Users:** Retail forex traders who want structured chart analysis with education built in
**Status:** Demo / Pre-production

---

## 2. Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite + Shadcn/UI + Tailwind + Zustand |
| Styling | Custom terminal theme (dark, neon green/red, JetBrains Mono) |
| Backend | Supabase Edge Functions (Deno) |
| AI | Lovable Cloud AI Gateway → Google Gemini 2.5 Flash |
| Auth | Supabase Auth (Google OAuth + Email) |
| Database | Supabase (Postgres) |
| State | Zustand with persistence |
| Routing | React Router v6 |

---

## 3. Core Features

### 3.1 Chart Analysis (`/analyze`)
- Upload chart screenshot (drag & drop or file picker) — max 10MB PNG/JPG
- Select trading pair (13 pairs: EUR/USD, GBP/JPY, XAU/USD, etc.)
- Select timeframe (1m → Weekly)
- Optional trader notes
- **Output:** Bias (bullish/bearish/neutral), Confidence %, Market Structure, Key Levels, Price Action, Trade Setup (direction, entry, SL, TP, R:R), Confluences, Warnings, Educational Note
- Auto-saves to history on completion
- Retry on transient network failure (up to 3 attempts)
- Retry queue and caching via Zustand + sessionStorage

### 3.2 History (`/history`)
- List all past analyses (newest first)
- Filter by bias, search by pair/timeframe/notes
- Click to view full breakdown
- Delete individual entries

### 3.3 Trading Journal (`/journal`)
- Link a saved analysis to a trade log entry
- Fields: entry price, exit price, position size, direction, outcome
- Track P&L, win rate over time

### 3.4 Dashboard (`/dashboard`)
- Summary stats: total analyses, bias distribution, win rate, avg R:R
- Quick-access to recent analyses

### 3.5 Auth (`/auth`)
- Google OAuth (primary)
- Email/password fallback
- Session rehydration with listener setup before getSession()

---

## 4. Data Model

### `chart_analyses`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| user_id | uuid | FK → auth.users |
| pair | text | e.g. "EUR/USD" |
| timeframe | text | e.g. "1H" |
| notes | text | nullable |
| bias | text | bullish/bearish/neutral |
| confidence | numeric | 0–100 |
| analysis | jsonb | full AI response |
| created_at | timestamptz | auto |

### `journal_entries`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| user_id | uuid | FK |
| analysis_id | uuid | nullable FK |
| pair | text | |
| direction | text | long/short |
| entry_price | numeric | |
| exit_price | numeric | nullable |
| position_size | numeric | |
| outcome | text | win/loss/breakeven |
| pnl | numeric | nullable |
| created_at | timestamptz | |

---

## 5. Edge Function: `analyze-chart`

**Endpoint:** `POST /supabase/functions/v1/analyze-chart`
**Auth:** None (public with API key via Lovable)
**Input:**
```json
{ "imageBase64": "data:image/png;base64,...", "pair": "EUR/USD", "timeframe": "1H", "notes": "price swept previous high" }
```
**Output:**
```json
{ "analysis": { "bias": "bearish", "confidence": 78, "marketStructure": "...", ... } }
```

**Error handling:**
- 429 → Rate limit, surface to user with retry suggestion
- 402 → AI credits exhausted
- 500 → Generic error with message

**Validation:** All AI output parsed through Zod schema before hitting UI. Invalid responses throw and trigger toast error.

---

## 6. Resilience Architecture

| Problem | Solution |
|---------|----------|
| Transient network loss | Retry with exponential backoff (500ms → 1.5s → 3s) |
| Invalid AI response | Zod schema validation; throws on parse failure |
| Unguarded async | Error boundaries + try/catch in every async function |
| Auth session expiry | Session rehydration before UI render; listener setup before getSession() |
| Page refresh mid-analysis | Zustand + sessionStorage persists input fields and result |
| Conflicting global CSS | `src/App.css` is the old Vite template — unused, safe to ignore; actual styles live in `src/index.css` |
| DB write failure | Auto-save wrapped in try/catch; toast on failure; analysis still shown to user |

---

## 7. Known Issues (Current Stack)

1. **Large bundle** — index.js is 690KB. Needs code-splitting (lazy routes, dynamic imports).
2. **No persistent HTTP service** — The demo dev server dies on sandbox restart. Need a proper hosted service for production.
3. **Service limit reached** — Free plan allows 1 hosted service. VentureMind API already occupies that slot.
4. **No loading states on history** — History page doesn't have skeleton/loader while fetching from Supabase.

---

## 8. Deployment Plan

### Demo Phase (Current)
- Run locally on sandbox: `npm run dev` on port 5174
- Share via local network URL for testing

### Production Switch (Planned)
**Option A — Supabase Hosting** (Recommended)
- Deploy edge functions to Supabase Cloud
- Keep React app on Vercel/Netlify/CDN
- Move away from Lovable Cloud AI Gateway to direct Gemini API key

**Option B — Zo Space Pages**
- Full React app deployed as zo.space pages
- Supabase for auth + database only
- Direct AI integration with user's own API key

**Option C — Convert to API-only**
- Edge function stays on Supabase
- User builds their own frontend consuming the API
- More flexibility, higher dev skill requirement

---

## 9. Security Considerations

- `LOVABLE_API_KEY` stored as Supabase secret — never exposed to client
- Supabase anon key used client-side; RLS policies enforce row-level access
- All user data filtered by `user_id` in queries
- Image base64 never logged to console in production
- Bearer token auth pattern documented for future API route protection

---

## 10. Upgrade Path

1. **Immediately:** Add `react.suspense` for code-splitting; reduce bundle size
2. **Short-term:** Add `loading.tsx` skeletons to History, Journal, Dashboard pages
3. **Medium-term:** Move AI integration from Lovable Gateway to user's own Gemini API key (cost control)
4. **Long-term:** Add real-time forex data (broker API), trade execution, portfolio tracking

---

*RFC Version: 1.0 — 18 April 2026*
*Author: Houdinnie / FX Terminal*