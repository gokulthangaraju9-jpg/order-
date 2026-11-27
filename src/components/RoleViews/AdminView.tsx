"use client";

import React, { useState } from "react";
import {
  Check,
  FileDown,
  MessageCircle,
  Truck,
  XCircle,
  IndianRupee,
  AlertCircle,
} from "lucide-react";
import {
  CreditNote,
  Customer,
  FactorySettings,
  Invoice,
  Item,
  Order,
  Payment,
  StockBalance,
} from "@/lib/types";
import { CustomerOutstandingSummary } from "@/lib/store/erpStore";
import { formatINR, rupeesToPaisa } from "@/lib/domain/money";
import { downloadInvoicePdf } from "@/lib/export/pdfAndExcel";

interface AdminViewProps {
  settings: FactorySettings;
  customers: Customer[];
  items: Item[];
  orders: Order[];
  invoices: Invoice[];
  creditNotes: CreditNote[];
  payments: Payment[];
  stockBalances: StockBalance[];
  customerOutstanding: CustomerOutstandingSummary[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function AdminView({
  settings,
  customers,
  items,
  orders,
  invoices,
  creditNotes,
  stockBalances,
  customerOutstanding,
  onRefresh,
  notify,
}: AdminViewProps) {
  const [editedQty, setEditedQty] = useState<Record<string, number>>({});
  const [payCustomerId, setPayCustomerId] = useState(customers[0]?.id ?? "");
  const [payAmountRs, setPayAmountRs] = useState(4000);
  const [payMode, setPayMode] = useState<"upi" | "bank_transfer" | "cash" | "cheque">("upi");
  const [payRef, setPayRef] = useState("UPI-REF-88421");
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleApproveAndInvoice = async (order: Order) => {
    setBusyId(order.id);
    try {
      const editLines = order.lines.map((l) => ({
        itemId: l.itemId,
        qty: editedQty[order.id] ?? l.qty,
        unitPricePaisa: l.unitPricePaisa,
      }));
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve_invoice",
          editLines,
          actor: { name: "Factory Admin", role: "admin" },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Approval failed");
      notify(`Raised GST Invoice ${data.invoice.invoiceNumber}`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Approval failed", true);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (orderId: string) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          reason: "Rejected by Factory Admin",
          actor: { name: "Factory Admin", role: "admin" },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reject failed");
      notify(`Order ${data.order.orderNumber} rejected.`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Reject failed", true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDispatch = async (invoiceId: string) => {
    setBusyId(invoiceId);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "dispatch",
          actor: { name: "Factory Admin", role: "admin" },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Dispatch failed");
      notify(`Dispatched ${data.invoice.invoiceNumber}. Stock deducted.`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Dispatch failed", true);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelInvoice = async (invoiceId: string) => {
    setBusyId(invoiceId);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          reason: "Customer cancellation — Credit Note issued",
          actor: { name: "Factory Admin", role: "admin" },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cancellation failed");
      notify(`Issued Credit Note ${data.creditNote.creditNoteNumber}.`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Cancel failed", true);
    } finally {
      setBusyId(null);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const custInvoices = invoices.filter(
        (i) => i.customerId === payCustomerId && i.status !== "cancelled"
      );
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: payCustomerId,
          invoiceId: custInvoices[0]?.id,
          amountPaisa: rupeesToPaisa(payAmountRs),
          paymentMode: payMode,
          reference: payRef,
          actor: { name: "Factory Admin", role: "admin" },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payment failed");
      notify(`Recorded payment ${data.payment.paymentNumber}.`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Payment failed", true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Incoming Orders Verification */}
      <div className="rounded-md border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Order Verification & Stock Check
          </h2>
          <span className="font-mono text-xs text-slate-500">
            {orders.length} order(s)
          </span>
        </div>
        {orders.length === 0 ? (
          <p className="text-xs text-slate-500">No orders submitted yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Order #</th>
                  <th className="px-3 py-2.5 font-medium">Customer & Place of Supply</th>
                  <th className="px-3 py-2.5 font-medium">Salesman</th>
                  <th className="px-3 py-2.5 font-medium">Qty (pkts)</th>
                  <th className="px-3 py-2.5 font-medium">Stock Check</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orders.map((o) => {
                  const cust = customers.find((c) => c.id === o.customerId);
                  const line = o.lines[0];
                  const bal = stockBalances.find((b) => b.itemId === line?.itemId);
                  const requestedQty = editedQty[o.id] ?? line?.qty ?? 0;
                  const available = bal?.closingQty ?? 0;
                  const shortage = Math.max(0, requestedQty - available);
                  const isInterstate =
                    cust && cust.stateCode !== settings.stateCode;

                  return (
                    <tr key={o.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                        {o.orderNumber}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">{cust?.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {cust?.stateName} · {isInterstate ? "IGST 5%" : "CGST + SGST 5%"}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{o.salesmanName}</td>
                      <td className="px-3 py-2.5">
                        {o.status === "submitted" ? (
                          <input
                            type="number"
                            min={1}
                            value={requestedQty}
                            onChange={(e) =>
                              setEditedQty({
                                ...editedQty,
                                [o.id]: Number(e.target.value),
                              })
                            }
                            className="w-20 rounded-md border border-slate-300 px-2 py-1 font-mono tabular-nums"
                          />
                        ) : (
                          <span className="font-mono tabular-nums">{line?.qty}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">
                        {o.status === "dispatched" ? (
                          <span className="text-slate-500">Dispatched</span>
                        ) : shortage > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2 py-0.5 text-red-800">
                            <AlertCircle className="h-3 w-3" />
                            Shortage: {shortage} (Avail {available})
                          </span>
                        ) : (
                          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                            OK (Avail {available})
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {o.status === "submitted" && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === o.id}
                              onClick={() => handleApproveAndInvoice(o)}
                              className="inline-flex items-center gap-1 rounded-md border border-blue-700 bg-blue-700 px-2.5 py-1 text-white hover:bg-blue-800 disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" /> Approve & Invoice
                            </button>
                            <button
                              type="button"
                              disabled={busyId === o.id}
                              onClick={() => handleReject(o.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
                            >
                              <XCircle className="h-3 w-3" /> Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* GST Invoices & Dispatch */}
      <div className="rounded-md border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            GST Tax Invoices & Dispatch
          </h2>
          <span className="font-mono text-xs text-slate-500">
            {invoices.length} invoice(s)
          </span>
        </div>
        {invoices.length === 0 ? (
          <p className="text-xs text-slate-500">No invoices generated yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Invoice #</th>
                  <th className="px-3 py-2.5 font-medium">Customer</th>
                  <th className="px-3 py-2.5 text-right font-medium">Taxable</th>
                  <th className="px-3 py-2.5 font-medium">CGST / SGST / IGST</th>
                  <th className="px-3 py-2.5 text-right font-medium">Total</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoices.map((inv) => {
                  const cust = customers.find((c) => c.id === inv.customerId);
                  const waText = encodeURIComponent(
                    `Invoice ${inv.invoiceNumber} from ${settings.factoryName}: Total ${formatINR(
                      inv.totalPaisa
                    )}.`
                  );
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-mono font-semibold">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-3 py-2.5">{cust?.name}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatINR(inv.taxablePaisa)}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">
                        {inv.isInterstate
                          ? `IGST: ${formatINR(inv.igstPaisa)}`
                          : `CGST: ${formatINR(inv.cgstPaisa)} + SGST: ${formatINR(
                              inv.sgstPaisa
                            )}`}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatINR(inv.totalPaisa)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            inv.status === "dispatched"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : inv.status === "cancelled"
                              ? "border-red-200 bg-red-50 text-red-800"
                              : "border-blue-200 bg-blue-50 text-blue-800"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {inv.status === "posted" && (
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={() => handleDispatch(inv.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-900 bg-slate-900 px-2 py-1 text-white"
                            >
                              <Truck className="h-3 w-3" /> Dispatch
                            </button>
                          )}
                          {cust && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadInvoicePdf(inv, cust, settings, items)
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
                            >
                              <FileDown className="h-3 w-3" /> PDF
                            </button>
                          )}
                          <a
                            href={`https://wa.me/?text=${waText}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
                          >
                            <MessageCircle className="h-3 w-3" /> WhatsApp
                          </a>
                          {inv.status !== "cancelled" && (
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={() => handleCancelInvoice(inv.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-red-800"
                            >
                              Credit Note
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {creditNotes.length > 0 && (
          <div className="mt-3 text-xs text-slate-600">
            Credit Notes issued:{" "}
            <span className="font-mono">
              {creditNotes.map((cn) => cn.creditNoteNumber).join(", ")}
            </span>
          </div>
        )}
      </div>

      {/* Payments & Outstanding */}
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handlePayment}
          className="space-y-3 rounded-md border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <IndianRupee className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Record Payment Received
            </h2>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Customer
            </label>
            <select
              value={payCustomerId}
              onChange={(e) => setPayCustomerId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Amount (₹)
              </label>
              <input
                type="number"
                value={payAmountRs}
                onChange={(e) => setPayAmountRs(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Mode
              </label>
              <select
                value={payMode}
                onChange={(e) =>
                  setPayMode(
                    e.target.value as "upi" | "bank_transfer" | "cash" | "cheque"
                  )
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Reference
            </label>
            <input
              type="text"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-md border border-slate-900 bg-slate-900 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Record Payment
          </button>
        </form>

        <div className="rounded-md border border-slate-200 bg-white p-5 lg:col-span-2">
          <h3 className="mb-3 border-b border-slate-200 pb-3 text-sm font-semibold text-slate-900">
            Customer Receivables & Outstanding
          </h3>
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Customer</th>
                  <th className="px-3 py-2.5 text-right font-medium">Invoiced</th>
                  <th className="px-3 py-2.5 text-right font-medium">Paid</th>
                  <th className="px-3 py-2.5 text-right font-medium">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {customerOutstanding.map((row) => (
                  <tr key={row.customerId} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {row.customerName}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatINR(row.invoicedPaisa)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                      {formatINR(row.paidPaisa)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatINR(row.outstandingPaisa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
