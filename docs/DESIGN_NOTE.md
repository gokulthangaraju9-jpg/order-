# Design Note: Order-to-Audit System

## 1. Data Model & Ledger Architecture

Every physical stock balance in the system is **derived from an immutable `stock_ledger` table** (`opening + receipts - issues ± adjustments = closing`), never overwritten in place. Every ledger row stores `source_type`, `source_id`, and `source_ref` for full backward traceability.

```mermaid
erDiagram
    ITEMS ||--o{ BOMS : "finished_item"
    BOMS ||--|{ BOM_LINES : "requires"
    ITEMS ||--o{ BOM_LINES : "material_item"
    SUPPLIERS ||--o{ PURCHASES : "supplies"
    PURCHASES ||--|{ PURCHASE_LINES : "contains"
    BOMS ||--o{ PRODUCTION_RUNS : "executes"
    PRODUCTION_RUNS ||--|{ PRODUCTION_RUN_MATERIALS : "consumes"
    CUSTOMERS ||--o{ ORDERS : "places"
    ORDERS ||--|{ ORDER_LINES : "contains"
    ORDERS ||--o| INVOICES : "generates"
    INVOICES ||--|{ INVOICE_LINES : "billed"
    INVOICES ||--o{ CREDIT_NOTES : "cancelled_by"
    CUSTOMERS ||--o{ PAYMENTS : "pays"
    ITEMS ||--o{ STOCK_LEDGER : "movements"
```

## 2. BOM Consumption, Unit Conversion & Variance

- **Unit Conversion (`src/lib/domain/units.ts`):** Supports exact conversions between `kg ↔ g`, `litre ↔ ml`, and `carton ↔ packet` (configurable `packets_per_carton = 20`).
- **BOM Scaling:** For `N` batches, `planned_qty = qty_per_batch * N` and `planned_yield = expected_yield_qty * N`.
- **Ledger Posting on Production Run:**
  - `production_issue` (`-actual_qty`) for each raw material and good packaging consumed.
  - `production_scrap` (`-damaged_qty`) for damaged pouches/scrap so physical stock matches actuals.
  - `production_output` (`+actual_good_qty`) for finished packets produced.
- **Variance Flagging:** `variance_pct = ((actual - planned) / planned) * 100`. Any material or yield variance with `|variance_pct| > 3.0%` is automatically flagged.

## 3. GST, Integer-Paisa Arithmetic & Audit Trail

- **Zero Float Drift:** All monetary fields are stored as integer paisa (`BIGINT`, ₹1 = 100 paisa). `allocateProportionally` uses the largest-remainder method when splitting totals.
- **Place of Supply GST:** Comparing `factory_settings.state_code` (`33`, Tamil Nadu) with `customers.state_code`:
  - Same state → **CGST (50%) + SGST (50%)**
  - Different state → **IGST (100%)**
- **Immutability:** Posted invoices are never deleted; cancellations issue a `credit_notes` record and append a `credit_note_return` ledger entry if already dispatched. All mutations append to `audit_logs`.

## 4. Costing & Valuation Method

- **Inventory Valuation:** **Weighted Average Cost** computed from `opening` and `purchase` ledger entries (`sum(qty * rate) / sum(qty)`). Weighted average smooths raw-material price fluctuations (e.g., ₹42 opening flour + ₹45 new purchase = ₹43.13/kg) without requiring lot-picking on bulk flour silos.
- **Overhead Allocation:** Direct run overheads (labour + gas/power) are added to actual material + scrap cost and divided by `actual_good_qty`, surfacing the true unit cost per packet (`₹31.14/pkt` in the Section 5 benchmark) and gross margin against selling price (`₹50.00/pkt`).
