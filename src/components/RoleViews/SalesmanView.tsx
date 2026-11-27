"use client";

import React, { useEffect, useState } from "react";
import { Wifi, WifiOff, RefreshCw, Plus, CheckCircle2, Smartphone } from "lucide-react";
import { Customer, Item, Order } from "@/lib/types";
import { formatINR } from "@/lib/domain/money";

interface OfflineQueuedOrder {
  offlineClientId: string;
  customerId: string;
  salesmanName: string;
  itemId: string;
  qty: number;
  notes: string;
  createdAt: string;
}

interface SalesmanViewProps {
  customers: Customer[];
  items: Item[];
  orders: Order[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

const OFFLINE_KEY = "kaveri_offline_orders_v1";

export function SalesmanView({
  customers,
  items,
  orders,
  onRefresh,
  notify,
}: SalesmanViewProps) {
  const finishedGoods = items.filter((i) => i.category === "finished_good");
  const [salesmanName, setSalesmanName] = useState("Salesman A");
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [itemId, setItemId] = useState(finishedGoods[0]?.id ?? "");
  const [qty, setQty] = useState<number>(150);
  const [notes, setNotes] = useState("");
  const [isOffline, setIsOffline] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedOrder[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(OFFLINE_KEY);
      if (saved) setOfflineQueue(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  const persistQueue = (q: OfflineQueuedOrder[]) => {
    setOfflineQueue(q);
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(q));
  };

  const selectedItem = finishedGoods.find((i) => i.id === itemId);
  const selectedCustomer = customers.find((c) => c.id === customerId);
  const estTaxable = (selectedItem?.sellingPricePaisa ?? 0) * (qty || 0);
  const estGst = Math.round(
    (estTaxable * (selectedItem?.gstRateBps ?? 500)) / 10000
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !itemId || qty <= 0) return;

    const offlineClientId = `off-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`;

    if (isOffline) {
      const entry: OfflineQueuedOrder = {
        offlineClientId,
        customerId,
        salesmanName,
        itemId,
        qty,
        notes,
        createdAt: new Date().toISOString(),
      };
      persistQueue([entry, ...offlineQueue]);
      notify("Saved offline to device queue. Sync when network returns.");
      setNotes("");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          salesmanName,
          offlineClientId,
          notes,
          actor: { name: salesmanName, role: "salesman" },
          lines: [{ itemId, qty }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");
      notify(`Order ${data.order.orderNumber} submitted to factory.`);
      setNotes("");
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to submit", true);
    } finally {
      setSubmitting(false);
    }
  };

  const syncOfflineOrders = async () => {
    if (isOffline || offlineQueue.length === 0) return;
    setSubmitting(true);
    try {
      for (const q of offlineQueue) {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerId: q.customerId,
            salesmanName: q.salesmanName,
            offlineClientId: q.offlineClientId,
            notes: q.notes ? `${q.notes} (synced offline)` : "Synced from offline queue",
            actor: { name: q.salesmanName, role: "salesman" },
            lines: [{ itemId: q.itemId, qty: q.qty }],
          }),
        });
        if (!res.ok) throw new Error("Sync failed for an offline order");
      }
      persistQueue([]);
      notify(`Synced ${offlineQueue.length} offline order(s) to factory.`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Sync failed", true);
    } finally {
      setSubmitting(false);
    }
  };

  const myOrders = orders.filter((o) => o.salesmanName === salesmanName);

  return (
    <div className="mx-auto max-w-md space-y-4">
      {/* Mobile Shell Header */}
      <div className="rounded-md border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-slate-700">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Field App View
              </p>
              <h2 className="text-sm font-semibold text-slate-900">
                Quick Order Capture
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOffline(!isOffline)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
              isOffline
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : "border-emerald-300 bg-emerald-50 text-emerald-800"
            }`}
          >
            {isOffline ? (
              <>
                <WifiOff className="h-3.5 w-3.5" /> Offline
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5" /> Online
              </>
            )}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {["Salesman A", "Salesman B"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSalesmanName(s)}
              className={`rounded-md border py-1.5 text-xs font-semibold ${
                salesmanName === s
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="flex items-center justify-between rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <span>
            <strong>{offlineQueue.length}</strong> order(s) queued on device
          </span>
          <button
            type="button"
            disabled={isOffline || submitting}
            onClick={syncOfflineOrders}
            className="inline-flex items-center gap-1 rounded-md border border-amber-800 bg-amber-800 px-2.5 py-1 font-medium text-white disabled:opacity-50"
          >
            <RefreshCw className="h-3 w-3" /> Sync Now
          </button>
        </div>
      )}

      {/* Order Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-md border border-slate-200 bg-white p-4"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Customer (Retailer / Distributor)
          </label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.stateName}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Product
            </label>
            <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {finishedGoods.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({formatINR(item.sellingPricePaisa)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Qty (pkts)
            </label>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Quick-Tap Qty Presets */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-500">Quick qty:</span>
          {[50, 100, 120, 150, 200].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setQty(preset)}
              className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                qty === preset
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Delivery / Scheme Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note for billing desk"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Taxable ({qty || 0} pkts)</span>
            <span className="font-mono tabular-nums">{formatINR(estTaxable)}</span>
          </div>
          <div className="mt-1 flex justify-between text-slate-600">
            <span>
              Est. GST (
              {selectedCustomer?.stateCode === "33" ? "CGST+SGST 5%" : "IGST 5%"})
            </span>
            <span className="font-mono tabular-nums">{formatINR(estGst)}</span>
          </div>
          <div className="mt-1.5 flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900">
            <span>Est. Order Total</span>
            <span className="font-mono tabular-nums">
              {formatINR(estTaxable + estGst)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-blue-700 bg-blue-700 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isOffline ? "Save Order Offline" : "Submit Order to Factory"}
        </button>
      </form>

      {/* My Orders */}
      <div className="rounded-md border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          My Orders ({salesmanName})
        </h3>
        {myOrders.length === 0 ? (
          <p className="text-xs text-slate-500">No orders submitted yet.</p>
        ) : (
          <div className="space-y-2">
            {myOrders.map((o) => {
              const cust = customers.find((c) => c.id === o.customerId);
              const total = o.lines.reduce((s, l) => s + l.lineTotalPaisa, 0);
              return (
                <div
                  key={o.id}
                  className="flex items-center justify-between rounded-md border border-slate-200 p-2.5 text-xs"
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-900">
                      {o.orderNumber}
                    </div>
                    <div className="text-slate-700">{cust?.name}</div>
                    <div className="font-mono text-slate-500 tabular-nums">
                      {o.lines.map((l) => `${l.qty} pkts`).join(", ")} ·{" "}
                      {formatINR(total)}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      o.status === "dispatched"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : o.status === "invoiced"
                        ? "border-blue-200 bg-blue-50 text-blue-800"
                        : o.status === "rejected"
                        ? "border-red-200 bg-red-50 text-red-800"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {o.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
