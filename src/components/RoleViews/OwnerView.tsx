"use client";

import React from "react";
import {
  AlertTriangle,
  TrendingUp,
  Package,
  IndianRupee,
  ShoppingCart,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { ErpState, ITEM_IDS } from "@/lib/store/seedData";
import { CustomerOutstandingSummary } from "@/lib/store/erpStore";
import { StockBalance } from "@/lib/types";
import { formatINR } from "@/lib/domain/money";

interface OwnerViewProps {
  state: ErpState;
  stockBalances: StockBalance[];
  customerOutstanding: CustomerOutstandingSummary[];
}

export function OwnerView({
  state,
  stockBalances,
  customerOutstanding,
}: OwnerViewProps) {
  const murukkuStock = stockBalances.find(
    (b) => b.itemId === ITEM_IDS.MURUKKU_200G
  );
  const murukkuItem = state.items.find((i) => i.id === ITEM_IDS.MURUKKU_200G);
  const latestRun = state.productionRuns[0];
  const totalOutstanding = customerOutstanding.reduce(
    (s, c) => s + c.outstandingPaisa,
    0
  );
  const totalInvoiced = customerOutstanding.reduce(
    (s, c) => s + c.invoicedPaisa,
    0
  );

  const flaggedVariances = state.productionRuns.flatMap((r) => {
    const list: string[] = [];
    if (r.yieldFlagged) {
      list.push(`${r.runNumber}: Yield ${r.yieldVariancePct}% (${r.actualGoodQty}/${r.plannedYieldQty} pkts)`);
    }
    for (const m of r.materials) {
      if (m.flagged) {
        const item = state.items.find((i) => i.id === m.itemId);
        list.push(
          `${r.runNumber}: ${item?.name} ${m.variancePct > 0 ? "+" : ""}${
            m.variancePct
          }%`
        );
      }
    }
    return list;
  });

  const marginPaisa =
    latestRun && murukkuItem
      ? murukkuItem.sellingPricePaisa - latestRun.costPerPacketPaisa
      : null;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-md border border-slate-200 border-l-4 border-l-blue-700 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Sales Orders
            </span>
            <ShoppingCart className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {state.orders.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.orders.filter((o) => o.status === "submitted").length} awaiting approval
          </div>
        </div>

        <div className="rounded-md border border-slate-200 border-l-4 border-l-emerald-700 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Finished Stock
            </span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {murukkuStock?.closingQty ?? 0}{" "}
            <span className="text-sm font-normal text-slate-500">pkts</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Murukku 200 g · {state.stockLedger.length} ledger rows
          </div>
        </div>

        <div className="rounded-md border border-slate-200 border-l-4 border-l-slate-900 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Cost / Packet
            </span>
            <TrendingUp className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {latestRun ? formatINR(latestRun.costPerPacketPaisa) : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {marginPaisa !== null
              ? `Gross margin ${formatINR(marginPaisa)} / pkt`
              : "Log production run to compute"}
          </div>
        </div>

        <div className="rounded-md border border-slate-200 border-l-4 border-l-amber-600 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Outstanding Dues
            </span>
            <IndianRupee className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatINR(totalOutstanding)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Of {formatINR(totalInvoiced)} total invoiced
          </div>
        </div>
      </div>

      {/* Connected Loops Overview */}
      <div className="rounded-md border border-slate-200 bg-white p-4">
        <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Linked Factory Loops (Single-Entry Traceability)
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div>
              <span className="font-semibold text-slate-900">Sales Loop</span>
              <div className="mt-0.5 flex items-center gap-1 text-slate-600">
                Order <ArrowRight className="h-3 w-3" /> GST Invoice{" "}
                <ArrowRight className="h-3 w-3" /> Dispatch{" "}
                <ArrowRight className="h-3 w-3" /> Collection
              </div>
            </div>
            <span className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono font-semibold tabular-nums">
              {state.invoices.length} inv
            </span>
          </div>
          <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div>
              <span className="font-semibold text-slate-900">
                Production Loop
              </span>
              <div className="mt-0.5 flex items-center gap-1 text-slate-600">
                Purchase <ArrowRight className="h-3 w-3" /> BOM Issue{" "}
                <ArrowRight className="h-3 w-3" /> Output{" "}
                <ArrowRight className="h-3 w-3" /> Variance
              </div>
            </div>
            <span className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono font-semibold tabular-nums">
              {state.productionRuns.length} runs
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Variance Alerts */}
        <div className="rounded-md border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Production Variance Alerts
              </h3>
            </div>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600">
              Tolerance ±{state.settings.varianceTolerancePct}%
            </span>
          </div>
          {flaggedVariances.length === 0 ? (
            <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              All production runs within tolerance.
            </div>
          ) : (
            <ul className="space-y-2 text-xs">
              {flaggedVariances.map((msg, idx) => (
                <li
                  key={idx}
                  className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 font-mono text-red-900"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-700" />
                  {msg}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Stock & Reorder Status */}
        <div className="rounded-md border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Ledger Stock & Reorder Levels
            </h3>
            <span className="text-[11px] text-slate-500">
              {stockBalances.length} active SKUs
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {stockBalances.map((b) => {
              const ratio =
                b.reorderLevel > 0
                  ? Math.min(100, Math.round((b.closingQty / (b.reorderLevel * 3)) * 100))
                  : 100;
              return (
                <div
                  key={b.itemId}
                  className="flex items-center justify-between gap-4 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-900">
                        {b.name}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {b.closingQty} {b.baseUnit}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-slate-100">
                      <div
                        className={`h-1.5 ${
                          b.isLowStock ? "bg-amber-600" : "bg-slate-800"
                        }`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      b.isLowStock
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {b.isLowStock ? "LOW" : "OK"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
