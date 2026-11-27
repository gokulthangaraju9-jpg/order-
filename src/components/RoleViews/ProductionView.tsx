"use client";

import React, { useState } from "react";
import { AlertTriangle, Factory, PackagePlus } from "lucide-react";
import {
  Bom,
  Item,
  ProductionRun,
  StockBalance,
  Supplier,
} from "@/lib/types";
import { formatINR, rupeesToPaisa } from "@/lib/domain/money";
import { computeVariancePct, isVarianceFlagged } from "@/lib/domain/production";

interface ProductionViewProps {
  items: Item[];
  boms: Bom[];
  suppliers: Supplier[];
  stockBalances: StockBalance[];
  productionRuns: ProductionRun[];
  tolerancePct: number;
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function ProductionView({
  items,
  boms,
  suppliers,
  stockBalances,
  productionRuns,
  tolerancePct,
  onRefresh,
  notify,
}: ProductionViewProps) {
  const rawAndPack = items.filter((i) => i.category !== "finished_good");
  const activeBom = boms[0];

  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [purchaseItemId, setPurchaseItemId] = useState(rawAndPack[0]?.id ?? "");
  const [purchaseQty, setPurchaseQty] = useState(60);
  const [purchaseRateRs, setPurchaseRateRs] = useState(45);
  const [batchNo, setBatchNo] = useState("FLR-2026-01");
  const [savingPurchase, setSavingPurchase] = useState(false);

  const [batches, setBatches] = useState(1);
  const [actualGoodQty, setActualGoodQty] = useState(188);
  const [labourRs, setLabourRs] = useState(1200);
  const [overheadRs, setOverheadRs] = useState(600);
  const [materialActuals, setMaterialActuals] = useState<
    Record<string, { actual: number; damaged: number }>
  >(() => {
    const init: Record<string, { actual: number; damaged: number }> = {};
    if (activeBom) {
      for (const l of activeBom.lines) {
        init[l.materialItemId] = { actual: l.qtyPerBatch, damaged: 0 };
      }
    }
    return init;
  });
  const [savingRun, setSavingRun] = useState(false);

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPurchase(true);
    try {
      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          actor: { name: "Production Supervisor", role: "production" },
          lines: [
            {
              itemId: purchaseItemId,
              qty: purchaseQty,
              unitRatePaisa: rupeesToPaisa(purchaseRateRs),
              batchNo,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Purchase failed");
      notify(`Purchase ${data.purchase.purchaseNumber} recorded in stock ledger.`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Purchase failed", true);
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleRunSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBom) return;
    setSavingRun(true);
    try {
      const materials = activeBom.lines.map((l) => ({
        itemId: l.materialItemId,
        actualQty: materialActuals[l.materialItemId]?.actual ?? l.qtyPerBatch * batches,
        damagedQty: materialActuals[l.materialItemId]?.damaged ?? 0,
      }));
      const res = await fetch("/api/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bomId: activeBom.id,
          batches,
          actualGoodQty,
          labourCostPaisa: rupeesToPaisa(labourRs),
          overheadCostPaisa: rupeesToPaisa(overheadRs),
          materials,
          actor: { name: "Production Supervisor", role: "production" },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Run failed");
      notify(
        `Run ${data.run.runNumber} saved. Cost/pkt: ${formatINR(
          data.run.costPerPacketPaisa
        )}`
      );
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Run failed", true);
    } finally {
      setSavingRun(false);
    }
  };

  const plannedYield = (activeBom?.expectedYieldQty ?? 200) * batches;
  const yieldVar = computeVariancePct(plannedYield, actualGoodQty);
  const yieldFlagged = isVarianceFlagged(yieldVar, tolerancePct);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Raw Material Purchase */}
        <form
          onSubmit={handlePurchase}
          className="space-y-3 rounded-md border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <PackagePlus className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Record Raw Material Purchase
            </h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Supplier
            </label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Material / Packaging Item
            </label>
            <select
              value={purchaseItemId}
              onChange={(e) => setPurchaseItemId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {rawAndPack.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.baseUnit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Quantity
              </label>
              <input
                type="number"
                step="0.01"
                value={purchaseQty}
                onChange={(e) => setPurchaseQty(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Rate (₹ / unit)
              </label>
              <input
                type="number"
                step="0.01"
                value={purchaseRateRs}
                onChange={(e) => setPurchaseRateRs(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Batch No
            </label>
            <input
              type="text"
              value={batchNo}
              onChange={(e) => setBatchNo(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={savingPurchase}
            className="w-full rounded-md border border-slate-900 bg-slate-900 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Record Purchase & Update Ledger
          </button>
        </form>

        {/* BOM Production Run */}
        <form
          onSubmit={handleRunSubmit}
          className="space-y-4 rounded-md border border-slate-200 bg-white p-5 lg:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Factory className="h-4 w-4 text-slate-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Log Production Run — {activeBom?.batchName}
              </h2>
            </div>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600">
              Tolerance: ±{tolerancePct}%
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Batches
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={batches}
                onChange={(e) => setBatches(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Actual Good (pkts)
              </label>
              <input
                type="number"
                value={actualGoodQty}
                onChange={(e) => setActualGoodQty(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Labour (₹)
              </label>
              <input
                type="number"
                value={labourRs}
                onChange={(e) => setLabourRs(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Gas / Power (₹)
              </label>
              <input
                type="number"
                value={overheadRs}
                onChange={(e) => setOverheadRs(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          {/* BOM Material Table */}
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Material</th>
                  <th className="px-3 py-2 font-medium">Avail</th>
                  <th className="px-3 py-2 font-medium">Planned</th>
                  <th className="px-3 py-2 font-medium">Actual Used</th>
                  <th className="px-3 py-2 font-medium">Damaged/Scrap</th>
                  <th className="px-3 py-2 font-medium">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeBom?.lines.map((line) => {
                  const item = items.find((i) => i.id === line.materialItemId);
                  const bal = stockBalances.find(
                    (b) => b.itemId === line.materialItemId
                  );
                  const planned = line.qtyPerBatch * batches;
                  const entry = materialActuals[line.materialItemId] ?? {
                    actual: planned,
                    damaged: 0,
                  };
                  const vPct = computeVariancePct(
                    planned,
                    entry.actual + entry.damaged
                  );
                  const flagged = isVarianceFlagged(vPct, tolerancePct);

                  return (
                    <tr key={line.id}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {item?.name}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                        {bal?.closingQty ?? 0} {line.unit}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                        {planned} {line.unit}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="0.1"
                          value={entry.actual}
                          onChange={(e) =>
                            setMaterialActuals({
                              ...materialActuals,
                              [line.materialItemId]: {
                                ...entry,
                                actual: Number(e.target.value),
                              },
                            })
                          }
                          className="w-24 rounded-md border border-slate-300 px-2 py-1 font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={entry.damaged}
                          onChange={(e) =>
                            setMaterialActuals({
                              ...materialActuals,
                              [line.materialItemId]: {
                                ...entry,
                                damaged: Number(e.target.value),
                              },
                            })
                          }
                          className="w-20 rounded-md border border-slate-300 px-2 py-1 font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${
                            flagged
                              ? "border-red-300 bg-red-50 text-red-800"
                              : "border-slate-200 bg-slate-50 text-slate-700"
                          }`}
                        >
                          {flagged && <AlertTriangle className="h-3 w-3" />}
                          {vPct > 0 ? `+${vPct}%` : `${vPct}%`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              Expected: <strong>{plannedYield} pkts</strong> · Actual:{" "}
              <strong>{actualGoodQty} pkts</strong> · Yield Variance:{" "}
              <span
                className={`font-mono font-semibold ${
                  yieldFlagged ? "text-red-700" : "text-emerald-700"
                }`}
              >
                {yieldVar > 0 ? `+${yieldVar}%` : `${yieldVar}%`}
                {yieldFlagged ? " (FLAGGED >3%)" : ""}
              </span>
            </div>
            <button
              type="submit"
              disabled={savingRun}
              className="rounded-md border border-blue-700 bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Save Production Run & Post Stock
            </button>
          </div>
        </form>
      </div>

      {/* Recent Production Runs */}
      <div className="rounded-md border border-slate-200 bg-white p-5">
        <h3 className="mb-3 border-b border-slate-200 pb-3 text-sm font-semibold text-slate-900">
          Production Runs & Cost per Packet
        </h3>
        {productionRuns.length === 0 ? (
          <p className="text-xs text-slate-500">No production runs recorded yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Run #</th>
                  <th className="px-3 py-2.5 font-medium">Planned / Actual</th>
                  <th className="px-3 py-2.5 font-medium">Yield Var</th>
                  <th className="px-3 py-2.5 text-right font-medium">Material Cost</th>
                  <th className="px-3 py-2.5 text-right font-medium">Overheads</th>
                  <th className="px-3 py-2.5 text-right font-medium">Total Cost</th>
                  <th className="px-3 py-2.5 text-right font-medium">Cost / Packet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {productionRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 font-mono font-semibold">{run.runNumber}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">
                      {run.plannedYieldQty} / {run.actualGoodQty} pkts
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 ${
                          run.yieldFlagged
                            ? "border-red-300 bg-red-50 text-red-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800"
                        }`}
                      >
                        {run.yieldVariancePct}%
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatINR(run.materialCostPaisa)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatINR(run.labourCostPaisa + run.overheadCostPaisa)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-medium tabular-nums">
                      {formatINR(run.totalCostPaisa)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatINR(run.costPerPacketPaisa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
