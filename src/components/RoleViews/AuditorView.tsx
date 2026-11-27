"use client";

import React, { useState } from "react";
import { FileSpreadsheet, FileText, Download } from "lucide-react";
import { ErpState } from "@/lib/store/seedData";
import { CustomerOutstandingSummary } from "@/lib/store/erpStore";
import { StockBalance } from "@/lib/types";
import { formatINR, paisaToRupees } from "@/lib/domain/money";
import {
  exportRowsToCsv,
  exportRowsToExcel,
  exportTableToPdf,
} from "@/lib/export/pdfAndExcel";

interface AuditorViewProps {
  state: ErpState;
  stockBalances: StockBalance[];
  customerOutstanding: CustomerOutstandingSummary[];
}

type ReportTab =
  | "sales"
  | "gst"
  | "purchases"
  | "stock"
  | "production"
  | "collections"
  | "audit";

export function AuditorView({
  state,
  stockBalances,
  customerOutstanding,
}: AuditorViewProps) {
  const [tab, setTab] = useState<ReportTab>("stock");
  const [fromDate, setFromDate] = useState("2026-01-01");
  const [toDate, setToDate] = useState("2027-12-31");

  const activeInvoices = state.invoices.filter(
    (i) =>
      i.status !== "cancelled" &&
      i.invoiceDate >= fromDate &&
      i.invoiceDate <= toDate
  );

  const filteredPurchases = state.purchases.filter(
    (p) => p.purchaseDate >= fromDate && p.purchaseDate <= toDate
  );

  const filteredRuns = state.productionRuns.filter(
    (r) => r.runDate >= fromDate && r.runDate <= toDate
  );

  const handleExport = (kind: "xlsx" | "csv" | "pdf") => {
    if (tab === "sales") {
      const rows = activeInvoices.map((i) => {
        const c = state.customers.find((cu) => cu.id === i.customerId);
        return {
          InvoiceNo: i.invoiceNumber,
          Date: i.invoiceDate,
          Customer: c?.name ?? i.customerId,
          State: i.placeOfSupplyState,
          TaxableINR: paisaToRupees(i.taxablePaisa),
          CGST_INR: paisaToRupees(i.cgstPaisa),
          SGST_INR: paisaToRupees(i.sgstPaisa),
          IGST_INR: paisaToRupees(i.igstPaisa),
          TotalINR: paisaToRupees(i.totalPaisa),
          Status: i.status,
        };
      });
      if (kind === "xlsx") exportRowsToExcel("sales-register", "Sales", rows);
      else if (kind === "csv") exportRowsToCsv("sales-register", rows);
      else
        exportTableToPdf(
          "sales-register",
          "Monthly Sales Register",
          Object.keys(rows[0] ?? { Info: "" }),
          rows.map((r) => Object.values(r).map(String))
        );
    } else if (tab === "stock") {
      const rows = stockBalances.map((b) => ({
        SKU: b.sku,
        Item: b.name,
        Category: b.category,
        Unit: b.baseUnit,
        Opening: b.openingQty,
        Receipts: b.receiptsQty,
        Issues: b.issuesQty,
        Closing: b.closingQty,
        WeightedAvgINR: paisaToRupees(b.weightedAvgCostPaisa),
      }));
      if (kind === "xlsx") exportRowsToExcel("stock-summary", "Stock", rows);
      else if (kind === "csv") exportRowsToCsv("stock-summary", rows);
      else
        exportTableToPdf(
          "stock-summary",
          "Stock Summary Report",
          Object.keys(rows[0] ?? { Info: "" }),
          rows.map((r) => Object.values(r).map(String))
        );
    } else if (tab === "gst") {
      const rows = activeInvoices.map((i) => ({
        InvoiceNo: i.invoiceNumber,
        PlaceOfSupply: `${i.placeOfSupplyState} (${i.placeOfSupplyCode})`,
        SupplyType: i.isInterstate ? "Interstate (IGST)" : "Intrastate (CGST+SGST)",
        TaxableINR: paisaToRupees(i.taxablePaisa),
        CGST_INR: paisaToRupees(i.cgstPaisa),
        SGST_INR: paisaToRupees(i.sgstPaisa),
        IGST_INR: paisaToRupees(i.igstPaisa),
        TotalTaxINR: paisaToRupees(i.cgstPaisa + i.sgstPaisa + i.igstPaisa),
      }));
      if (kind === "xlsx") exportRowsToExcel("gst-gstr1-summary", "GST", rows);
      else if (kind === "csv") exportRowsToCsv("gst-gstr1-summary", rows);
      else
        exportTableToPdf(
          "gst-gstr1-summary",
          "GST Outward Supplies (GSTR-1 / GSTR-3B)",
          Object.keys(rows[0] ?? { Info: "" }),
          rows.map((r) => Object.values(r).map(String))
        );
    } else if (tab === "production") {
      const rows = filteredRuns.map((r) => ({
        RunNo: r.runNumber,
        Date: r.runDate,
        PlannedQty: r.plannedYieldQty,
        ActualGoodQty: r.actualGoodQty,
        YieldVariancePct: r.yieldVariancePct,
        MaterialCostINR: paisaToRupees(r.materialCostPaisa),
        OverheadsINR: paisaToRupees(r.labourCostPaisa + r.overheadCostPaisa),
        CostPerPacketINR: paisaToRupees(r.costPerPacketPaisa),
      }));
      if (kind === "xlsx") exportRowsToExcel("production-report", "Production", rows);
      else if (kind === "csv") exportRowsToCsv("production-report", rows);
      else
        exportTableToPdf(
          "production-report",
          "Production Variance & Costing Report",
          Object.keys(rows[0] ?? { Info: "" }),
          rows.map((r) => Object.values(r).map(String))
        );
    } else if (tab === "collections") {
      const rows = customerOutstanding.map((c) => ({
        Customer: c.customerName,
        State: c.stateName,
        InvoicedINR: paisaToRupees(c.invoicedPaisa),
        PaidINR: paisaToRupees(c.paidPaisa),
        OutstandingINR: paisaToRupees(c.outstandingPaisa),
        Age0to30: paisaToRupees(c.bucket0to30Paisa),
        Age31to60: paisaToRupees(c.bucket31to60Paisa),
        Age60Plus: paisaToRupees(c.bucket60PlusPaisa),
      }));
      if (kind === "xlsx") exportRowsToExcel("receivables-ageing", "Ageing", rows);
      else if (kind === "csv") exportRowsToCsv("receivables-ageing", rows);
      else
        exportTableToPdf(
          "receivables-ageing",
          "Receivables & Customer Ageing",
          Object.keys(rows[0] ?? { Info: "" }),
          rows.map((r) => Object.values(r).map(String))
        );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Read-Only Audit Workspace
          </p>
          <h2 className="text-sm font-semibold text-slate-900">
            Monthly Accounts, GST, Stock Ledger & Variance Reports
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-md border border-slate-300 px-2 py-1.5 font-mono"
          />
          <span className="text-slate-500">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-md border border-slate-300 px-2 py-1.5 font-mono"
          />
          <button
            type="button"
            onClick={() => handleExport("xlsx")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-900 bg-slate-900 px-2.5 py-1.5 font-medium text-white hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["stock", "Stock Summary & Ledger"],
            ["sales", "Sales Register"],
            ["gst", "GST (GSTR-1 / 3B)"],
            ["purchases", "Purchase Register"],
            ["production", "Production & Variance"],
            ["collections", "Collections & Ageing"],
            ["audit", "Audit Trail"],
          ] as Array<[ReportTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              tab === key
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Report Content */}
      <div className="rounded-md border border-slate-200 bg-white p-4">
        {tab === "stock" && (
          <div className="space-y-6">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Ledger-Derived Stock Summary
              </h3>
              <div className="overflow-x-auto rounded-md border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-3 py-2.5">SKU</th>
                      <th className="px-3 py-2.5">Item</th>
                      <th className="px-3 py-2.5 text-right">Opening</th>
                      <th className="px-3 py-2.5 text-right">Receipts</th>
                      <th className="px-3 py-2.5 text-right">Issues/Sales</th>
                      <th className="px-3 py-2.5 text-right">Closing</th>
                      <th className="px-3 py-2.5 text-right">Avg Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                    {stockBalances.map((b) => (
                      <tr key={b.itemId} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2">{b.sku}</td>
                        <td className="px-3 py-2 font-sans font-medium">{b.name}</td>
                        <td className="px-3 py-2 text-right">{b.openingQty} {b.baseUnit}</td>
                        <td className="px-3 py-2 text-right text-emerald-700">+{b.receiptsQty}</td>
                        <td className="px-3 py-2 text-right text-amber-800">-{b.issuesQty}</td>
                        <td className="px-3 py-2 text-right font-semibold">{b.closingQty} {b.baseUnit}</td>
                        <td className="px-3 py-2 text-right">{formatINR(b.weightedAvgCostPaisa)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Immutable Stock Ledger ({state.stockLedger.length} entries)
              </h3>
              <div className="max-h-72 overflow-y-auto rounded-md border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-3 py-2">Source Ref</th>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2">Movement</th>
                      <th className="px-3 py-2 text-right">Qty Delta</th>
                      <th className="px-3 py-2 text-right">Unit Cost</th>
                      <th className="px-3 py-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {[...state.stockLedger].reverse().map((e) => {
                      const item = state.items.find((i) => i.id === e.itemId);
                      return (
                        <tr key={e.id} className="hover:bg-slate-50/60">
                          <td className="px-3 py-1.5 font-mono">{e.sourceRef}</td>
                          <td className="px-3 py-1.5">{item?.name}</td>
                          <td className="px-3 py-1.5 font-mono">{e.movementType}</td>
                          <td
                            className={`px-3 py-1.5 text-right font-mono font-medium tabular-nums ${
                              e.qtyDelta >= 0 ? "text-emerald-700" : "text-red-700"
                            }`}
                          >
                            {e.qtyDelta > 0 ? `+${e.qtyDelta}` : e.qtyDelta}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                            {formatINR(e.unitCostPaisa)}
                          </td>
                          <td className="px-3 py-1.5 text-slate-600">{e.notes}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "sales" && (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2.5">Invoice #</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-right">Taxable</th>
                  <th className="px-3 py-2.5 text-right">Total GST</th>
                  <th className="px-3 py-2.5 text-right">Grand Total</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeInvoices.map((inv) => {
                  const c = state.customers.find((cu) => cu.id === inv.customerId);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 font-mono">{inv.invoiceNumber}</td>
                      <td className="px-3 py-2">{inv.invoiceDate}</td>
                      <td className="px-3 py-2">{c?.name}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {formatINR(inv.taxablePaisa)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {formatINR(inv.cgstPaisa + inv.sgstPaisa + inv.igstPaisa)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {formatINR(inv.totalPaisa)}
                      </td>
                      <td className="px-3 py-2 uppercase">{inv.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "gst" && (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2.5">Invoice #</th>
                  <th className="px-3 py-2.5">Place of Supply</th>
                  <th className="px-3 py-2.5 text-right">Taxable</th>
                  <th className="px-3 py-2.5 text-right">CGST (2.5%)</th>
                  <th className="px-3 py-2.5 text-right">SGST (2.5%)</th>
                  <th className="px-3 py-2.5 text-right">IGST (5%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {activeInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2">{inv.invoiceNumber}</td>
                    <td className="px-3 py-2 font-sans">
                      {inv.placeOfSupplyState} ({inv.placeOfSupplyCode})
                    </td>
                    <td className="px-3 py-2 text-right">{formatINR(inv.taxablePaisa)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(inv.cgstPaisa)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(inv.sgstPaisa)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(inv.igstPaisa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "purchases" && (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2.5">Purchase #</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Supplier</th>
                  <th className="px-3 py-2.5">Items</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredPurchases.map((p) => {
                  const sup = state.suppliers.find((s) => s.id === p.supplierId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 font-mono">{p.purchaseNumber}</td>
                      <td className="px-3 py-2">{p.purchaseDate}</td>
                      <td className="px-3 py-2">{sup?.name}</td>
                      <td className="px-3 py-2">
                        {p.lines
                          .map((l) => {
                            const item = state.items.find((i) => i.id === l.itemId);
                            return `${item?.name}: ${l.qty} ${l.unit} @ ${formatINR(
                              l.unitRatePaisa
                            )}`;
                          })
                          .join("; ")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {formatINR(p.totalPaisa)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "production" && (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2.5">Run #</th>
                  <th className="px-3 py-2.5">Planned / Actual</th>
                  <th className="px-3 py-2.5">Yield Var</th>
                  <th className="px-3 py-2.5 text-right">Material Cost</th>
                  <th className="px-3 py-2.5 text-right">Overheads</th>
                  <th className="px-3 py-2.5 text-right">Cost / Packet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {filteredRuns.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2">{r.runNumber}</td>
                    <td className="px-3 py-2">
                      {r.plannedYieldQty} / {r.actualGoodQty} pkts
                    </td>
                    <td className="px-3 py-2">{r.yieldVariancePct}%</td>
                    <td className="px-3 py-2 text-right">{formatINR(r.materialCostPaisa)}</td>
                    <td className="px-3 py-2 text-right">
                      {formatINR(r.labourCostPaisa + r.overheadCostPaisa)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatINR(r.costPerPacketPaisa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "collections" && (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-right">Invoiced</th>
                  <th className="px-3 py-2.5 text-right">Collected</th>
                  <th className="px-3 py-2.5 text-right">Outstanding</th>
                  <th className="px-3 py-2.5 text-right">0–30d</th>
                  <th className="px-3 py-2.5 text-right">31–60d</th>
                  <th className="px-3 py-2.5 text-right">60+d</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {customerOutstanding.map((c) => (
                  <tr key={c.customerId} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2 font-sans font-medium">
                      {c.customerName}
                    </td>
                    <td className="px-3 py-2 text-right">{formatINR(c.invoicedPaisa)}</td>
                    <td className="px-3 py-2 text-right text-emerald-700">
                      {formatINR(c.paidPaisa)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatINR(c.outstandingPaisa)}
                    </td>
                    <td className="px-3 py-2 text-right">{formatINR(c.bucket0to30Paisa)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(c.bucket31to60Paisa)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(c.bucket60PlusPaisa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "audit" && (
          <div className="max-h-96 overflow-y-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-1.5 font-mono text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-1.5">
                      {log.actorName} ({log.actorRole})
                    </td>
                    <td className="px-3 py-1.5 font-mono">{log.action}</td>
                    <td className="px-3 py-1.5 text-slate-700">{log.summary}</td>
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
