-- 002_rls_and_views.sql
-- Ledger-derived stock balance view (security_invoker = true) & RLS policies.

create or replace view public.stock_balances
with (security_invoker = true) as
select
  i.id as item_id,
  i.sku,
  i.name,
  i.category,
  i.base_unit,
  i.reorder_level,
  coalesce(sum(case when sl.movement_type = 'opening' then sl.qty_delta else 0 end), 0) as opening_qty,
  coalesce(sum(case when sl.movement_type in ('purchase', 'production_output', 'credit_note_return') then sl.qty_delta else 0 end), 0) as receipts_qty,
  coalesce(sum(case when sl.movement_type in ('production_issue', 'production_scrap', 'dispatch') then abs(sl.qty_delta) else 0 end), 0) as issues_qty,
  coalesce(sum(case when sl.movement_type = 'adjustment' then sl.qty_delta else 0 end), 0) as adjustment_qty,
  coalesce(sum(sl.qty_delta), 0) as closing_qty
from public.items i
left join public.stock_ledger sl on sl.item_id = i.id
group by i.id, i.sku, i.name, i.category, i.base_unit, i.reorder_level;

-- Helper function to read role from app_metadata (never user_metadata)
create or replace function public.current_app_role()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'salesman');
$$;

-- Enable RLS on all public tables
alter table public.factory_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.boms enable row level security;
alter table public.bom_lines enable row level security;
alter table public.suppliers enable row level security;
alter table public.customers enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_lines enable row level security;
alter table public.production_runs enable row level security;
alter table public.production_run_materials enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.credit_notes enable row level security;
alter table public.payments enable row level security;
alter table public.stock_ledger enable row level security;
alter table public.audit_logs enable row level security;

-- Read policies for authenticated users
create policy "authenticated_read_settings" on public.factory_settings for select to authenticated using (true);
create policy "authenticated_read_items" on public.items for select to authenticated using (true);
create policy "authenticated_read_boms" on public.boms for select to authenticated using (true);
create policy "authenticated_read_bom_lines" on public.bom_lines for select to authenticated using (true);
create policy "authenticated_read_suppliers" on public.suppliers for select to authenticated using (true);
create policy "authenticated_read_customers" on public.customers for select to authenticated using (true);
create policy "authenticated_read_purchases" on public.purchases for select to authenticated using (public.current_app_role() in ('admin', 'production', 'auditor', 'owner'));
create policy "authenticated_read_purchase_lines" on public.purchase_lines for select to authenticated using (public.current_app_role() in ('admin', 'production', 'auditor', 'owner'));
create policy "authenticated_read_runs" on public.production_runs for select to authenticated using (public.current_app_role() in ('admin', 'production', 'auditor', 'owner'));
create policy "authenticated_read_run_materials" on public.production_run_materials for select to authenticated using (public.current_app_role() in ('admin', 'production', 'auditor', 'owner'));
create policy "authenticated_read_invoices" on public.invoices for select to authenticated using (public.current_app_role() in ('admin', 'auditor', 'owner', 'salesman'));
create policy "authenticated_read_invoice_lines" on public.invoice_lines for select to authenticated using (public.current_app_role() in ('admin', 'auditor', 'owner', 'salesman'));
create policy "authenticated_read_credit_notes" on public.credit_notes for select to authenticated using (public.current_app_role() in ('admin', 'auditor', 'owner'));
create policy "authenticated_read_payments" on public.payments for select to authenticated using (public.current_app_role() in ('admin', 'auditor', 'owner'));
create policy "authenticated_read_ledger" on public.stock_ledger for select to authenticated using (true);
create policy "authenticated_read_audit" on public.audit_logs for select to authenticated using (public.current_app_role() in ('admin', 'auditor', 'owner'));

-- Profiles: own profile or admin/owner
create policy "profiles_select" on public.profiles for select to authenticated
using ((select auth.uid()) = id or public.current_app_role() in ('admin', 'owner'));

-- Orders: salesman sees own orders; admin/auditor/owner/production see all
create policy "orders_select" on public.orders for select to authenticated
using (
  public.current_app_role() in ('admin', 'auditor', 'owner', 'production')
  or salesman_id = (select auth.uid())
);

create policy "orders_insert" on public.orders for insert to authenticated
with check (
  public.current_app_role() in ('salesman', 'admin', 'owner')
);

create policy "orders_update" on public.orders for update to authenticated
using (public.current_app_role() in ('admin', 'owner'))
with check (public.current_app_role() in ('admin', 'owner'));

create policy "order_lines_select" on public.order_lines for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (public.current_app_role() in ('admin', 'auditor', 'owner', 'production') or o.salesman_id = (select auth.uid()))
  )
);

create policy "order_lines_insert" on public.order_lines for insert to authenticated
with check (public.current_app_role() in ('salesman', 'admin', 'owner'));

-- Production & Purchase writes: production, admin, owner
create policy "purchases_write" on public.purchases for insert to authenticated
with check (public.current_app_role() in ('production', 'admin', 'owner'));

create policy "purchase_lines_write" on public.purchase_lines for insert to authenticated
with check (public.current_app_role() in ('production', 'admin', 'owner'));

create policy "runs_write" on public.production_runs for insert to authenticated
with check (public.current_app_role() in ('production', 'admin', 'owner'));

create policy "runs_update" on public.production_runs for update to authenticated
using (public.current_app_role() in ('production', 'admin', 'owner'))
with check (public.current_app_role() in ('production', 'admin', 'owner'));

create policy "run_materials_write" on public.production_run_materials for insert to authenticated
with check (public.current_app_role() in ('production', 'admin', 'owner'));

-- Invoices, Credit Notes, Payments: admin, owner
create policy "invoices_write" on public.invoices for insert to authenticated
with check (public.current_app_role() in ('admin', 'owner'));

create policy "invoices_update" on public.invoices for update to authenticated
using (public.current_app_role() in ('admin', 'owner'))
with check (public.current_app_role() in ('admin', 'owner'));

create policy "invoice_lines_write" on public.invoice_lines for insert to authenticated
with check (public.current_app_role() in ('admin', 'owner'));

create policy "credit_notes_write" on public.credit_notes for insert to authenticated
with check (public.current_app_role() in ('admin', 'owner'));

create policy "payments_write" on public.payments for insert to authenticated
with check (public.current_app_role() in ('admin', 'owner'));

-- Stock ledger & audit logs: append-only for operational roles
create policy "ledger_insert" on public.stock_ledger for insert to authenticated
with check (public.current_app_role() in ('admin', 'production', 'owner'));

create policy "audit_insert" on public.audit_logs for insert to authenticated
with check (public.current_app_role() in ('salesman', 'admin', 'production', 'owner'));
