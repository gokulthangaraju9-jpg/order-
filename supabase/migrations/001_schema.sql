-- 001_schema.sql
-- Order-to-Audit System for Small Food Manufacturer (Supabase / PostgreSQL)
-- Money stored in integer paisa (BIGINT); quantities stored in NUMERIC(14,4).

create extension if not exists "pgcrypto";

create table if not exists public.factory_settings (
  id uuid primary key default gen_random_uuid(),
  factory_name text not null default 'Kaveri Traditional Snacks Pvt Ltd',
  gstin text not null default '33AABCK1234F1Z5',
  state_name text not null default 'Tamil Nadu',
  state_code text not null default '33',
  address text not null default 'SIDCO Industrial Estate, Thuvakudi, Tiruchirappalli, Tamil Nadu',
  financial_year text not null default '2026-27',
  variance_tolerance_pct numeric(5,2) not null default 3.00,
  costing_method text not null default 'weighted_average' check (costing_method in ('weighted_average', 'fifo', 'last_price')),
  overhead_rule text not null default 'per_run_actual',
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('salesman', 'admin', 'production', 'auditor', 'owner')),
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  category text not null check (category in ('raw_material', 'packaging', 'finished_good')),
  base_unit text not null check (base_unit in ('kg', 'g', 'litre', 'ml', 'piece', 'packet', 'carton')),
  pack_size_grams numeric(10,2),
  packets_per_carton int,
  hsn_code text not null default '21069099',
  gst_rate_bps int not null default 500, -- 500 bps = 5.00%
  selling_price_paisa bigint not null default 0,
  standard_cost_paisa bigint not null default 0,
  reorder_level numeric(14,4) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.boms (
  id uuid primary key default gen_random_uuid(),
  finished_item_id uuid not null references public.items(id) on delete restrict,
  version int not null default 1,
  batch_name text not null,
  expected_yield_qty numeric(14,4) not null check (expected_yield_qty > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bom_lines (
  id uuid primary key default gen_random_uuid(),
  bom_id uuid not null references public.boms(id) on delete cascade,
  material_item_id uuid not null references public.items(id) on delete restrict,
  qty_per_batch numeric(14,4) not null check (qty_per_batch > 0),
  unit text not null check (unit in ('kg', 'g', 'litre', 'ml', 'piece', 'packet', 'carton'))
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  gstin text,
  state_name text not null,
  state_code text not null,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  customer_type text not null check (customer_type in ('retailer', 'distributor')),
  gstin text,
  state_name text not null,
  state_code text not null,
  phone text,
  email text,
  address text,
  assigned_salesman_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_number text not null unique,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  invoice_number text,
  purchase_date date not null default current_date,
  total_paisa bigint not null check (total_paisa >= 0),
  notes text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  qty numeric(14,4) not null check (qty > 0),
  unit text not null,
  unit_rate_paisa bigint not null check (unit_rate_paisa >= 0),
  line_total_paisa bigint not null check (line_total_paisa >= 0),
  batch_no text,
  expiry_date date
);

create table if not exists public.production_runs (
  id uuid primary key default gen_random_uuid(),
  run_number text not null unique,
  bom_id uuid not null references public.boms(id) on delete restrict,
  finished_item_id uuid not null references public.items(id) on delete restrict,
  batches numeric(10,4) not null check (batches > 0),
  planned_yield_qty numeric(14,4) not null,
  actual_good_qty numeric(14,4) not null check (actual_good_qty >= 0),
  yield_variance_pct numeric(8,4) not null default 0,
  yield_flagged boolean not null default false,
  labour_cost_paisa bigint not null default 0 check (labour_cost_paisa >= 0),
  overhead_cost_paisa bigint not null default 0 check (overhead_cost_paisa >= 0),
  material_cost_paisa bigint not null default 0 check (material_cost_paisa >= 0),
  total_cost_paisa bigint not null default 0 check (total_cost_paisa >= 0),
  cost_per_packet_paisa bigint not null default 0 check (cost_per_packet_paisa >= 0),
  status text not null default 'completed' check (status in ('draft', 'completed')),
  run_date date not null default current_date,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.production_run_materials (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.production_runs(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  planned_qty numeric(14,4) not null,
  actual_qty numeric(14,4) not null check (actual_qty >= 0),
  damaged_qty numeric(14,4) not null default 0 check (damaged_qty >= 0),
  unit text not null,
  variance_pct numeric(8,4) not null default 0,
  flagged boolean not null default false,
  unit_cost_paisa bigint not null default 0,
  line_cost_paisa bigint not null default 0
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  salesman_id uuid,
  salesman_name text not null,
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected', 'invoiced', 'dispatched')),
  order_date date not null default current_date,
  offline_client_id text unique,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  qty numeric(14,4) not null check (qty > 0),
  unit_price_paisa bigint not null check (unit_price_paisa >= 0),
  line_total_paisa bigint not null check (line_total_paisa >= 0)
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  financial_year text not null,
  order_id uuid references public.orders(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete restrict,
  place_of_supply_state text not null,
  place_of_supply_code text not null,
  is_interstate boolean not null default false,
  taxable_paisa bigint not null check (taxable_paisa >= 0),
  cgst_paisa bigint not null default 0 check (cgst_paisa >= 0),
  sgst_paisa bigint not null default 0 check (sgst_paisa >= 0),
  igst_paisa bigint not null default 0 check (igst_paisa >= 0),
  total_paisa bigint not null check (total_paisa >= 0),
  status text not null default 'posted' check (status in ('posted', 'dispatched', 'cancelled')),
  invoice_date date not null default current_date,
  dispatched_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  hsn_code text not null,
  qty numeric(14,4) not null check (qty > 0),
  unit_price_paisa bigint not null,
  gst_rate_bps int not null,
  taxable_paisa bigint not null,
  cgst_paisa bigint not null default 0,
  sgst_paisa bigint not null default 0,
  igst_paisa bigint not null default 0,
  total_paisa bigint not null
);

create table if not exists public.credit_notes (
  id uuid primary key default gen_random_uuid(),
  credit_note_number text not null unique,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  reason text not null,
  total_paisa bigint not null check (total_paisa >= 0),
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  payment_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  invoice_id uuid references public.invoices(id) on delete restrict,
  amount_paisa bigint not null check (amount_paisa > 0),
  payment_mode text not null default 'bank_transfer' check (payment_mode in ('cash', 'upi', 'bank_transfer', 'cheque')),
  reference text,
  payment_date date not null default current_date,
  created_by uuid,
  created_at timestamptz not null default now()
);

-- Immutable stock ledger: closing balance is ALWAYS derived from this table.
create table if not exists public.stock_ledger (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete restrict,
  movement_type text not null check (
    movement_type in (
      'opening',
      'purchase',
      'production_issue',
      'production_output',
      'production_scrap',
      'dispatch',
      'adjustment',
      'credit_note_return'
    )
  ),
  qty_delta numeric(14,4) not null,
  unit_cost_paisa bigint not null default 0,
  source_type text not null,
  source_id uuid,
  source_ref text not null,
  batch_no text,
  expiry_date date,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

-- Performance indexes on all FKs and query filters
create index if not exists idx_stock_ledger_item_created on public.stock_ledger(item_id, created_at);
create index if not exists idx_stock_ledger_source on public.stock_ledger(source_type, source_id);
create index if not exists idx_orders_customer_status on public.orders(customer_id, status);
create index if not exists idx_orders_date on public.orders(order_date desc);
create index if not exists idx_invoices_customer_date on public.invoices(customer_id, invoice_date desc);
create index if not exists idx_payments_customer_invoice on public.payments(customer_id, invoice_id);
create index if not exists idx_production_runs_date on public.production_runs(run_date desc);
create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id, created_at desc);
