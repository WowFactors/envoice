# Envoice – Income & Expense Management

A simple, modern finance tracker for small businesses: daily income and expenses,
monthly and weekly reports, statistics, recurring expenses, and CSV / PDF exports.
All amounts are in Indian Rupees (₹1,00,000) and dates are DD/MM/YYYY.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn-style UI components ·
Lucide icons · Recharts · Supabase (PostgreSQL + Auth + Row Level Security).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

With no Supabase keys the app runs in **local mode**: no login, data is saved in the browser,
and six months of sample data are loaded on first launch (remove it from **Settings → Sample data**).

## Connect Supabase (accounts + cloud database)

1. Create a project at supabase.com.
2. Open **SQL Editor → New query**, paste `supabase/schema.sql`, and run it. This creates the
   `users`, `categories`, `transactions` and `recurring_expenses` tables, foreign keys,
   triggers and the Row Level Security policies (each user can only see their own rows).
3. Copy `.env.example` to `.env.local` and fill in the Project URL and publishable key
   (Project Settings → API).
4. Restart `npm run dev`. You'll land on `/login`; create an account. Default categories are
   created automatically; load sample data from the empty dashboard or Settings if you want it.

## Features

| Area | What it does |
| --- | --- |
| Dashboard | Income, expenses, net profit and transaction count with % change vs the previous period; Jan–Dec grouped bar chart (current month highlighted, year from the top bar); income and expense donuts; financial-health read; scheduled expenses due; latest 10 transactions. Global filter: This Month, Last Month, Last 3/6 Months, This Year, Custom range. |
| Add Income / Add Expense | Validated forms (amount > 0, max 2 decimals), quick-select chips for your most-used categories, inline "New category", payment modes, notes, double-submit protection. A floating **Quick Add** (bottom nav "+" on mobile) opens the same form in a dialog. |
| Transactions | Filter by type, category and date range, search, sort by date/amount, pagination, edit, delete with confirmation, CSV export of the filtered list. |
| Monthly Reports | Any month/year: summary, income and expense by category, profit analysis with margin and comparison to the previous month. Print, CSV and PDF export. |
| Weekly Reports | Monday–Sunday totals, daily bar chart and table, previous / current / next week navigation. |
| Statistics | Month-over-month growth, profit trend, top categories, average daily expenses, average monthly income, highest income/expense months, overall performance. Yearly summary as PDF or CSV. |
| Recurring | Weekly / monthly / yearly schedules with start and optional end dates. Schedules are reminders only; a payment counts only when you record it, and each due date can be paid once (enforced by a unique constraint), so nothing is duplicated. |
| Categories | All 12 income and 38 expense defaults (grouped), add / edit / delete, icon and colour pickers, enable/disable. A category that has transactions can only be deleted after you move them to another category. |
| Settings | Business name (used on reports), load/remove sample data, export everything, sign out / erase local data. |

## Project structure

```
supabase/schema.sql          Tables, constraints, triggers, RLS policies, safe category delete RPC
src/lib/types.ts             Domain types
src/lib/data/                Repository interface + Supabase and local (browser) implementations
src/lib/store.tsx            App state, auth bootstrap, all create/update/delete actions
src/lib/analytics.ts         Totals, ranges, category grouping, series, health, recurring schedule logic
src/lib/demo.ts              Deterministic 6-month sample data
src/lib/export.ts            CSV and PDF (jsPDF) exports
src/components/              UI primitives, charts, layout (sidebar, top bar, mobile nav, Quick Add)
src/app/(app)/               Pages: dashboard, transactions, income/expense forms, reports, statistics…
src/app/login/               Sign in / create account (Supabase mode)
```

Every figure is calculated from the transactions themselves. Nothing is hard-coded, and adding,
editing or deleting a transaction updates every card, chart and report right away.

Note: PDFs use "Rs." instead of "₹" because jsPDF's built-in fonts have no rupee glyph.
