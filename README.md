# Kaveri Traditional Snacks — Order-to-Audit System

Working prototype of an **Order-to-Audit ERP** for a small-scale packaged South Indian snacks manufacturer (NIT Tiruchirappalli internship problem statement). Links the **Sales Loop** (`Salesman Order -> Admin Verification -> GST Invoice -> Dispatch -> Receivables`) and **Production Loop** (`Purchase -> Raw Stock -> BOM Production Run -> Variance & Costing -> Finished Goods`) at an immutable, ledger-derived inventory core.

## Stack & Justification

- **Frontend:** React 19 + Next.js 16 (App Router) + Tailwind CSS 4 using a strict **flat design** system (1px borders, solid surfaces, zero shadows/gradients, tabular numerals for ₹ amounts and quantities).
- **Backend:** Next.js API Routes with Zod validation and integer-paisa monetary arithmetic (`BIGINT` paisa, zero floating-point drift).
- **Database:** Supabase (PostgreSQL) with Row-Level Security (`app_metadata.role`), `security_invoker = true` ledger-derived views, and Section 5 benchmark SQL migrations in `supabase/migrations/`. Includes a deterministic local demo store fallback so evaluators can run `npm run dev` immediately without external credentials.

## Quick Start

```bash
npm install
npm test        # Runs unit tests for money, units, GST, variance, and Section 5 benchmark math
npm run dev     # Starts http://localhost:3000 (Local Demo Mode with Section 5 seed data)
```

### Connecting to Supabase (Optional for Production Postgres)

1. Create a Supabase project and run the 3 SQL files in `supabase/migrations/` in order:
   - `001_schema.sql`
   - `002_rls_and_views.sql`
   - `003_seed_benchmark.sql`
2. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

## Role-Based Views

Switch roles in the top bar (or via Supabase Auth `app_metadata.role` in production):
- **Owner:** Live KPIs (orders, finished goods, latest cost/packet & margin, variance alerts, receivables, low-stock alerts).
- **Salesman (Mobile):** Mobile-first order form, offline queue (`localStorage`) with one-click sync when network returns, order status tracking.
- **Factory Admin:** Order verification with live stock availability & shortage flags, qty editing, GST invoice generation (CGST+SGST vs IGST), PDF download, WhatsApp share, dispatch, credit-note cancellation, and payment recording.
- **Production Floor:** Raw material purchase entry, BOM-driven production run logger, planned-vs-actual consumption & yield variance alerts (> ±3%), and per-run costing.
- **Accountant / Auditor (Read-Only):** Date-filterable Sales Register, GST Summary (GSTR-1/3B), Purchase Register, Stock Summary & Immutable Ledger, Production Variance, Receivables Ageing, Audit Trail, and Excel/CSV/PDF exports.

## Section 5 Benchmark Results

Click **"Run Sec. 5 Benchmark"** in the top header to execute all 9 steps automatically on fresh seed data:

| Check | Expected | System Output |
| --- | --- | --- |
| Flour closing balance | 120 kg (100 + 60 − 40) | **120 kg** |
| Oil closing balance | 19.5 L (30 − 10.5) | **19.5 L** |
| Pouches closing balance | 306 (500 − 188 − 6) | **306 pieces** |
| Finished goods after run | 238 packets (50 + 188) | **238 packets** |
| Finished goods after Retailer A dispatch | 88 packets (238 − 150) | **88 packets** |
| Yield variance | 188 vs 200 (−6%, flagged) | **−6% (Flagged > 3%)** |
| Oil consumption variance | 10.5 vs 10 (+5%, flagged) | **+5% (Flagged > 3%)** |
| Retailer A invoice | ₹7,500 + ₹187.50 CGST + ₹187.50 SGST = ₹7,875 | **₹7,875.00** |
| Retailer A outstanding | ₹3,875 (₹7,875 − ₹4,000) | **₹3,875.00** |
| Distributor B order | Shortage of 32 packets flagged; IGST applies | **Shortage: 32 pkts (Avail 88); IGST 5%** |
| Cost per packet | Valuation + overhead rule stated | **₹31.14 / packet** (Weighted Avg + Actual Run Overheads) |

### Costing & Valuation Explanation
- **Material Valuation:** **Weighted Average Cost** across opening stock and purchases. For Flour: `(100 kg × ₹42 + 60 kg × ₹45) / 160 kg = ₹43.13/kg` (`4313` paisa). Total material + packaging consumed (including 6 damaged pouches): `₹4,055.20`.
- **Overhead Allocation:** Actual labour (`₹1,200`) + gas/power (`₹600`) = `₹1,800` allocated directly to the run, divided by `188` good packets produced → `(₹4,055.20 + ₹1,800.00) / 188 = ₹31.14 / packet` (Margin vs ₹50.00 selling price: **₹18.86 / packet**).

## Scope Coverage (Section 6)
- **Must Have:** Role views (5 roles), Item/BOM/Customer/Supplier masters, mobile-friendly order entry & admin approval, GST Invoice PDF, BOM production run updating raw & finished stock, planned vs actual variance, ledger-derived stock summary & ledger, Excel/CSV/PDF exports.
- **Should Have:** Purchases & suppliers, payments & ageing, cost per packet with overheads, GSTR-1/3B summary, variance alerts (>3%), owner dashboard.
- **Stretch Goals Implemented:** Offline order capture with `localStorage` queue & idempotent sync, batch & expiry fields, reorder-level low-stock alerts, credit-note invoice cancellation (no deletion of posted invoices), full audit trail.
