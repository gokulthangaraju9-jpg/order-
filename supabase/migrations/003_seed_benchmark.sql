-- 003_seed_benchmark.sql
-- Seeds Section 5 Master Data: Murukku 200 g BOM, Opening Stock, Customers, Supplier.

insert into public.factory_settings (
  id, factory_name, gstin, state_name, state_code, address, financial_year, variance_tolerance_pct, costing_method, overhead_rule
) values (
  '00000000-0000-0000-0000-000000000001',
  'Kaveri Traditional Snacks Pvt Ltd',
  '33AABCK1234F1Z5',
  'Tamil Nadu',
  '33',
  'SIDCO Industrial Estate, Thuvakudi, Tiruchirappalli, Tamil Nadu',
  '2026-27',
  3.00,
  'weighted_average',
  'per_run_actual'
) on conflict (id) do nothing;

-- Items (Raw Materials, Packaging, Finished Goods)
insert into public.items (id, sku, name, category, base_unit, pack_size_grams, packets_per_carton, hsn_code, gst_rate_bps, selling_price_paisa, standard_cost_paisa, reorder_level) values
  ('10000000-0000-0000-0000-000000000001', 'RM-FLOUR',  'Rice & Urad Flour',    'raw_material',  'kg',     null, null, '11029090', 0,   0,    4200,  50),
  ('10000000-0000-0000-0000-000000000002', 'RM-OIL',    'Cooking Oil',          'raw_material',  'litre',  null, null, '15119090', 500, 0,    14000, 15),
  ('10000000-0000-0000-0000-000000000003', 'RM-SPICE',  'Salt & Spice Mix',     'raw_material',  'kg',     null, null, '09109100', 500, 0,    20000, 3),
  ('10000000-0000-0000-0000-000000000004', 'PK-POUCH200','200 g Pouch',         'packaging',     'piece',  null, null, '39232990', 1800,0,    250,   200),
  ('10000000-0000-0000-0000-000000000005', 'PK-CARTON', 'Master Carton (20 pkts)','packaging',   'piece',  null, null, '48191010', 1800,0,    1500,  15),
  ('10000000-0000-0000-0000-000000000006', 'FG-MRK200', 'Murukku 200 g',        'finished_good', 'packet', 200,  20,   '21069099', 500, 5000, 0,     40)
on conflict (sku) do nothing;

-- BOM for Murukku 200 g (1 batch = 200 packets expected)
insert into public.boms (id, finished_item_id, version, batch_name, expected_yield_qty, is_active) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', 1, 'Murukku 200 g Standard Batch', 200, true)
on conflict (id) do nothing;

insert into public.bom_lines (id, bom_id, material_item_id, qty_per_batch, unit) values
  ('21000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 40,   'kg'),
  ('21000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 10,   'litre'),
  ('21000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 1.2,  'kg'),
  ('21000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004', 200,  'piece'),
  ('21000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005', 10,   'piece')
on conflict (id) do nothing;

-- Supplier & Customers
insert into public.suppliers (id, name, gstin, state_name, state_code, phone) values
  ('30000000-0000-0000-0000-000000000001', 'Cauvery Agro Mills', '33AAACC9988D1Z2', 'Tamil Nadu', '33', '9842100001')
on conflict (id) do nothing;

insert into public.customers (id, name, customer_type, gstin, state_name, state_code, phone, email, address) values
  ('40000000-0000-0000-0000-000000000001', 'Retailer A (Trichy Supermart)', 'retailer', '33AABCR4321K1Z8', 'Tamil Nadu', '33', '9842101111', 'retailer.a@example.com', 'Thillai Nagar, Tiruchirappalli'),
  ('40000000-0000-0000-0000-000000000002', 'Distributor B (Bengaluru Foods)', 'distributor', '29AABCD8765M1Z4', 'Karnataka', '29', '9845002222', 'distributor.b@example.com', 'Yeshwanthpur, Bengaluru')
on conflict (id) do nothing;

-- Opening Stock Ledger Entries (Section 5)
insert into public.stock_ledger (id, item_id, movement_type, qty_delta, unit_cost_paisa, source_type, source_ref, batch_no, notes) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'opening', 100, 4200,  'opening', 'OPEN-2026-01', 'FLR-OPEN', 'Opening stock flour 100 kg @ Rs 42/kg'),
  ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'opening', 30,  14000, 'opening', 'OPEN-2026-02', 'OIL-OPEN', 'Opening stock cooking oil 30 L @ Rs 140/L'),
  ('50000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'opening', 5,   20000, 'opening', 'OPEN-2026-03', 'SPC-OPEN', 'Opening stock spice mix 5 kg @ Rs 200/kg'),
  ('50000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'opening', 500, 250,   'opening', 'OPEN-2026-04', 'PCH-OPEN', 'Opening stock 200 g pouches 500 pcs @ Rs 2.50'),
  ('50000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 'opening', 30,  1500,  'opening', 'OPEN-2026-05', 'CTN-OPEN', 'Opening stock cartons 30 pcs @ Rs 15'),
  ('50000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 'opening', 50,  3000,  'opening', 'OPEN-2026-06', 'MRK-OPEN', 'Opening stock Murukku 200 g 50 packets')
on conflict (id) do nothing;
