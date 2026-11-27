import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createBenchmarkSeedState, ErpState } from "./seedData";
import {
  AuditLog,
  Invoice,
  Order,
  Payment,
  ProductionRun,
  Purchase,
  Role,
  StockBalance,
} from "../types";
import { roundQty } from "../domain/units";
import {
  computeRunCosting,
  computeVariancePct,
  computeWeightedAverageUnitCostPaisa,
  isVarianceFlagged,
} from "../domain/production";
import { computeGstLine, isInterstateSupply } from "../domain/gst";

const DATA_DIR = path.join(process.cwd(), ".data");
const STATE_FILE = path.join(DATA_DIR, "erp-state.json");

export interface Actor {
  name: string;
  role: Role;
}

export function loadState(): ErpState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, "utf8");
      return JSON.parse(raw) as ErpState;
    }
  } catch {
    // Fall back to fresh seed state if file is unreadable
  }
  const seed = createBenchmarkSeedState();
  saveState(seed);
  return seed;
}

export function saveState(state: ErpState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

export function resetState(actor: Actor): ErpState {
  const seed = createBenchmarkSeedState();
  seed.auditLogs.unshift({
    id: randomUUID(),
    actorName: actor.name,
    actorRole: actor.role,
    action: "RESET_TO_SEED",
    entityType: "system",
    entityId: "benchmark-v1",
    summary: "Reset workspace to Section 5 benchmark seed data",
    createdAt: new Date().toISOString(),
  });
  saveState(seed);
  return seed;
}

function appendAudit(
  state: ErpState,
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
) {
  const log: AuditLog = {
    id: randomUUID(),
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  };
  state.auditLogs.unshift(log);
}

/**
 * Derives stock balances strictly from the immutable stock_ledger.
 */
export function computeStockBalances(state: ErpState): StockBalance[] {
  return state.items.map((item) => {
    const entries = state.stockLedger.filter((e) => e.itemId === item.id);
    let openingQty = 0;
    let receiptsQty = 0;
    let issuesQty = 0;
    let adjustmentQty = 0;
    let closingQty = 0;

    for (const e of entries) {
      closingQty = roundQty(closingQty + e.qtyDelta);
      if (e.movementType === "opening") {
        openingQty = roundQty(openingQty + e.qtyDelta);
      } else if (
        e.movementType === "purchase" ||
        e.movementType === "production_output" ||
        e.movementType === "credit_note_return"
      ) {
        receiptsQty = roundQty(receiptsQty + e.qtyDelta);
      } else if (
        e.movementType === "production_issue" ||
        e.movementType === "production_scrap" ||
        e.movementType === "dispatch"
      ) {
        issuesQty = roundQty(issuesQty + Math.abs(e.qtyDelta));
      } else if (e.movementType === "adjustment") {
        adjustmentQty = roundQty(adjustmentQty + e.qtyDelta);
      }
    }

    const weightedAvgCostPaisa =
      computeWeightedAverageUnitCostPaisa(
        entries.map((e) => ({
          movementType: e.movementType,
          qtyDelta: e.qtyDelta,
          unitCostPaisa: e.unitCostPaisa,
        }))
      ) || item.standardCostPaisa;

    return {
      itemId: item.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      baseUnit: item.baseUnit,
      reorderLevel: item.reorderLevel,
      openingQty,
      receiptsQty,
      issuesQty,
      adjustmentQty,
      closingQty,
      weightedAvgCostPaisa,
      isLowStock: closingQty <= item.reorderLevel,
    };
  });
}

export function recordPurchase(
  input: {
    supplierId: string;
    invoiceNumber?: string;
    purchaseDate?: string;
    notes?: string;
    lines: Array<{
      itemId: string;
      qty: number;
      unitRatePaisa: number;
      batchNo?: string;
      expiryDate?: string;
    }>;
  },
  actor: Actor
): Purchase {
  const state = loadState();
  const now = new Date().toISOString();
  const id = randomUUID();
  const purchaseNumber = `PUR/${state.settings.financialYear}/${String(
    state.purchases.length + 1
  ).padStart(4, "0")}`;

  const lines = input.lines.map((l) => {
    const item = state.items.find((i) => i.id === l.itemId);
    if (!item) throw new Error(`Unknown item: ${l.itemId}`);
    const lineTotalPaisa = Math.round(l.qty * l.unitRatePaisa);
    return {
      id: randomUUID(),
      itemId: l.itemId,
      qty: roundQty(l.qty),
      unit: item.baseUnit,
      unitRatePaisa: l.unitRatePaisa,
      lineTotalPaisa,
      batchNo: l.batchNo ?? null,
      expiryDate: l.expiryDate ?? null,
    };
  });

  const totalPaisa = lines.reduce((sum, l) => sum + l.lineTotalPaisa, 0);
  const purchase: Purchase = {
    id,
    purchaseNumber,
    supplierId: input.supplierId,
    invoiceNumber: input.invoiceNumber ?? null,
    purchaseDate: input.purchaseDate ?? now.slice(0, 10),
    totalPaisa,
    notes: input.notes ?? null,
    lines,
    createdAt: now,
  };

  state.purchases.unshift(purchase);

  for (const line of lines) {
    state.stockLedger.push({
      id: randomUUID(),
      itemId: line.itemId,
      movementType: "purchase",
      qtyDelta: line.qty,
      unitCostPaisa: line.unitRatePaisa,
      sourceType: "purchase",
      sourceId: purchase.id,
      sourceRef: purchase.purchaseNumber,
      batchNo: line.batchNo,
      expiryDate: line.expiryDate,
      notes: `Purchase ${purchase.purchaseNumber}`,
      createdAt: now,
    });
  }

  appendAudit(
    state,
    actor,
    "PURCHASE_RECORDED",
    "purchase",
    purchase.id,
    `Recorded ${purchase.purchaseNumber} (${lines.length} line(s), total ${totalPaisa} paisa)`
  );

  saveState(state);
  return purchase;
}

export function recordProductionRun(
  input: {
    bomId: string;
    batches: number;
    actualGoodQty: number;
    labourCostPaisa: number;
    overheadCostPaisa: number;
    runDate?: string;
    notes?: string;
    materials: Array<{
      itemId: string;
      actualQty: number;
      damagedQty?: number;
    }>;
  },
  actor: Actor
): ProductionRun {
  const state = loadState();
  const bom = state.boms.find((b) => b.id === input.bomId);
  if (!bom) throw new Error(`BOM not found: ${input.bomId}`);

  const balances = computeStockBalances(state);
  const tolerance = state.settings.varianceTolerancePct;
  const now = new Date().toISOString();
  const runId = randomUUID();
  const runNumber = `RUN/${state.settings.financialYear}/${String(
    state.productionRuns.length + 1
  ).padStart(4, "0")}`;

  const plannedYieldQty = roundQty(bom.expectedYieldQty * input.batches);
  const yieldVariancePct = computeVariancePct(plannedYieldQty, input.actualGoodQty);
  const yieldFlagged = isVarianceFlagged(yieldVariancePct, tolerance);

  const runMaterials = bom.lines.map((bomLine) => {
    const provided = input.materials.find((m) => m.itemId === bomLine.materialItemId);
    const plannedQty = roundQty(bomLine.qtyPerBatch * input.batches);
    const actualQty = roundQty(provided?.actualQty ?? plannedQty);
    const damagedQty = roundQty(provided?.damagedQty ?? 0);
    const totalConsumed = roundQty(actualQty + damagedQty);

    const bal = balances.find((b) => b.itemId === bomLine.materialItemId);
    const available = bal?.closingQty ?? 0;
    if (totalConsumed > available) {
      const itemName = bal?.name ?? bomLine.materialItemId;
      throw new Error(
        `Insufficient ${itemName}: need ${totalConsumed}, available ${available}`
      );
    }

    const unitCostPaisa = bal?.weightedAvgCostPaisa ?? 0;
    const variancePct = computeVariancePct(plannedQty, totalConsumed);
    const flagged = isVarianceFlagged(variancePct, tolerance);
    const lineCostPaisa = Math.round(totalConsumed * unitCostPaisa);

    return {
      id: randomUUID(),
      itemId: bomLine.materialItemId,
      plannedQty,
      actualQty,
      damagedQty,
      unit: bomLine.unit,
      variancePct,
      flagged,
      unitCostPaisa,
      lineCostPaisa,
    };
  });

  const costing = computeRunCosting({
    materials: runMaterials.map((m) => ({
      actualQty: m.actualQty,
      damagedQty: m.damagedQty,
      unitCostPaisa: m.unitCostPaisa,
    })),
    labourCostPaisa: input.labourCostPaisa,
    overheadCostPaisa: input.overheadCostPaisa,
    actualGoodQty: input.actualGoodQty,
  });

  const run: ProductionRun = {
    id: runId,
    runNumber,
    bomId: bom.id,
    finishedItemId: bom.finishedItemId,
    batches: input.batches,
    plannedYieldQty,
    actualGoodQty: roundQty(input.actualGoodQty),
    yieldVariancePct,
    yieldFlagged,
    labourCostPaisa: input.labourCostPaisa,
    overheadCostPaisa: input.overheadCostPaisa,
    materialCostPaisa: costing.materialCostPaisa,
    totalCostPaisa: costing.totalCostPaisa,
    costPerPacketPaisa: costing.costPerPacketPaisa,
    status: "completed",
    runDate: input.runDate ?? now.slice(0, 10),
    notes: input.notes ?? null,
    materials: runMaterials,
    createdAt: now,
  };

  state.productionRuns.unshift(run);

  // Append raw/packaging consumption + scrap to immutable stock ledger
  for (const m of runMaterials) {
    if (m.actualQty > 0) {
      state.stockLedger.push({
        id: randomUUID(),
        itemId: m.itemId,
        movementType: "production_issue",
        qtyDelta: -m.actualQty,
        unitCostPaisa: m.unitCostPaisa,
        sourceType: "production_run",
        sourceId: run.id,
        sourceRef: run.runNumber,
        batchNo: run.runNumber,
        expiryDate: null,
        notes: `Issued to ${run.runNumber}`,
        createdAt: now,
      });
    }
    if (m.damagedQty > 0) {
      state.stockLedger.push({
        id: randomUUID(),
        itemId: m.itemId,
        movementType: "production_scrap",
        qtyDelta: -m.damagedQty,
        unitCostPaisa: m.unitCostPaisa,
        sourceType: "production_run",
        sourceId: run.id,
        sourceRef: run.runNumber,
        batchNo: run.runNumber,
        expiryDate: null,
        notes: `Damaged/scrap in ${run.runNumber}`,
        createdAt: now,
      });
    }
  }

  // Append finished goods output to immutable stock ledger
  if (run.actualGoodQty > 0) {
    state.stockLedger.push({
      id: randomUUID(),
      itemId: run.finishedItemId,
      movementType: "production_output",
      qtyDelta: run.actualGoodQty,
      unitCostPaisa: run.costPerPacketPaisa,
      sourceType: "production_run",
      sourceId: run.id,
      sourceRef: run.runNumber,
      batchNo: run.runNumber,
      expiryDate: null,
      notes: `Output from ${run.runNumber}`,
      createdAt: now,
    });
  }

  appendAudit(
    state,
    actor,
    "PRODUCTION_RUN_RECORDED",
    "production_run",
    run.id,
    `Run ${run.runNumber}: ${run.actualGoodQty}/${run.plannedYieldQty} pkts (${run.yieldVariancePct}% yield var)`
  );

  saveState(state);
  return run;
}

export function createOrder(
  input: {
    customerId: string;
    salesmanName: string;
    orderDate?: string;
    offlineClientId?: string;
    notes?: string;
    lines: Array<{
      itemId: string;
      qty: number;
      unitPricePaisa?: number;
    }>;
  },
  actor: Actor
): Order {
  const state = loadState();
  if (input.offlineClientId) {
    const existing = state.orders.find(
      (o) => o.offlineClientId === input.offlineClientId
    );
    if (existing) return existing;
  }

  const now = new Date().toISOString();
  const orderNumber = `ORD/${state.settings.financialYear}/${String(
    state.orders.length + 1
  ).padStart(4, "0")}`;

  const lines = input.lines.map((l) => {
    const item = state.items.find((i) => i.id === l.itemId);
    if (!item) throw new Error(`Unknown item: ${l.itemId}`);
    const unitPricePaisa = l.unitPricePaisa ?? item.sellingPricePaisa;
    return {
      id: randomUUID(),
      itemId: l.itemId,
      qty: roundQty(l.qty),
      unitPricePaisa,
      lineTotalPaisa: Math.round(l.qty * unitPricePaisa),
    };
  });

  const order: Order = {
    id: randomUUID(),
    orderNumber,
    customerId: input.customerId,
    salesmanId: actor.name.toLowerCase().replace(/\s+/g, "-"),
    salesmanName: input.salesmanName,
    status: "submitted",
    orderDate: input.orderDate ?? now.slice(0, 10),
    offlineClientId: input.offlineClientId ?? null,
    notes: input.notes ?? null,
    lines,
    createdAt: now,
    updatedAt: now,
  };

  state.orders.unshift(order);
  appendAudit(
    state,
    actor,
    "ORDER_SUBMITTED",
    "order",
    order.id,
    `Submitted ${order.orderNumber} by ${order.salesmanName}`
  );
  saveState(state);
  return order;
}

export function approveAndInvoiceOrder(
  orderId: string,
  actor: Actor,
  options?: { editLines?: Array<{ itemId: string; qty: number; unitPricePaisa: number }> }
): { order: Order; invoice: Invoice } {
  const state = loadState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "submitted" && order.status !== "approved") {
    throw new Error(`Order ${order.orderNumber} is already ${order.status}`);
  }

  const customer = state.customers.find((c) => c.id === order.customerId);
  if (!customer) throw new Error("Customer not found");

  if (options?.editLines) {
    order.lines = options.editLines.map((l) => ({
      id: randomUUID(),
      itemId: l.itemId,
      qty: roundQty(l.qty),
      unitPricePaisa: l.unitPricePaisa,
      lineTotalPaisa: Math.round(l.qty * l.unitPricePaisa),
    }));
  }

  const balances = computeStockBalances(state);
  for (const line of order.lines) {
    const bal = balances.find((b) => b.itemId === line.itemId);
    const available = bal?.closingQty ?? 0;
    if (line.qty > available) {
      throw new Error(
        `Insufficient stock for ${bal?.name ?? line.itemId}: requested ${line.qty}, available ${available} (shortage of ${roundQty(line.qty - available)})`
      );
    }
  }

  const now = new Date().toISOString();
  const isInterstate = isInterstateSupply(
    state.settings.stateCode,
    customer.stateCode
  );

  const invoiceLines = order.lines.map((l) => {
    const item = state.items.find((i) => i.id === l.itemId)!;
    const gst = computeGstLine({
      qty: l.qty,
      unitPricePaisa: l.unitPricePaisa,
      gstRateBps: item.gstRateBps,
      isInterstate,
    });
    return {
      id: randomUUID(),
      itemId: l.itemId,
      hsnCode: item.hsnCode,
      qty: l.qty,
      unitPricePaisa: l.unitPricePaisa,
      gstRateBps: item.gstRateBps,
      taxablePaisa: gst.taxablePaisa,
      cgstPaisa: gst.cgstPaisa,
      sgstPaisa: gst.sgstPaisa,
      igstPaisa: gst.igstPaisa,
      totalPaisa: gst.totalPaisa,
    };
  });

  const invoiceNumber = `INV/${state.settings.financialYear}/${String(
    state.invoices.length + 1
  ).padStart(4, "0")}`;

  const invoice: Invoice = {
    id: randomUUID(),
    invoiceNumber,
    financialYear: state.settings.financialYear,
    orderId: order.id,
    customerId: customer.id,
    placeOfSupplyState: customer.stateName,
    placeOfSupplyCode: customer.stateCode,
    isInterstate,
    taxablePaisa: invoiceLines.reduce((s, l) => s + l.taxablePaisa, 0),
    cgstPaisa: invoiceLines.reduce((s, l) => s + l.cgstPaisa, 0),
    sgstPaisa: invoiceLines.reduce((s, l) => s + l.sgstPaisa, 0),
    igstPaisa: invoiceLines.reduce((s, l) => s + l.igstPaisa, 0),
    totalPaisa: invoiceLines.reduce((s, l) => s + l.totalPaisa, 0),
    status: "posted",
    invoiceDate: now.slice(0, 10),
    dispatchedAt: null,
    lines: invoiceLines,
    createdAt: now,
  };

  order.status = "invoiced";
  order.updatedAt = now;
  state.invoices.unshift(invoice);

  appendAudit(
    state,
    actor,
    "ORDER_INVOICED",
    "invoice",
    invoice.id,
    `Approved ${order.orderNumber} & raised ${invoice.invoiceNumber} (${isInterstate ? "IGST" : "CGST+SGST"})`
  );

  saveState(state);
  return { order, invoice };
}

export function rejectOrder(orderId: string, reason: string, actor: Actor): Order {
  const state = loadState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("Order not found");
  order.status = "rejected";
  order.notes = reason || order.notes;
  order.updatedAt = new Date().toISOString();
  appendAudit(
    state,
    actor,
    "ORDER_REJECTED",
    "order",
    order.id,
    `Rejected ${order.orderNumber}: ${reason}`
  );
  saveState(state);
  return order;
}

export function dispatchInvoice(invoiceId: string, actor: Actor): Invoice {
  const state = loadState();
  const invoice = state.invoices.find((i) => i.id === invoiceId);
  if (!invoice) throw new Error("Invoice not found");
  if (invoice.status !== "posted") {
    throw new Error(`Invoice ${invoice.invoiceNumber} is ${invoice.status}`);
  }

  const balances = computeStockBalances(state);
  for (const line of invoice.lines) {
    const bal = balances.find((b) => b.itemId === line.itemId);
    const available = bal?.closingQty ?? 0;
    if (line.qty > available) {
      throw new Error(
        `Insufficient stock to dispatch ${bal?.name ?? line.itemId}: need ${line.qty}, available ${available}`
      );
    }
  }

  const now = new Date().toISOString();
  for (const line of invoice.lines) {
    const bal = balances.find((b) => b.itemId === line.itemId);
    state.stockLedger.push({
      id: randomUUID(),
      itemId: line.itemId,
      movementType: "dispatch",
      qtyDelta: -line.qty,
      unitCostPaisa: bal?.weightedAvgCostPaisa ?? 0,
      sourceType: "invoice",
      sourceId: invoice.id,
      sourceRef: invoice.invoiceNumber,
      batchNo: null,
      expiryDate: null,
      notes: `Dispatched against ${invoice.invoiceNumber}`,
      createdAt: now,
    });
  }

  invoice.status = "dispatched";
  invoice.dispatchedAt = now;

  if (invoice.orderId) {
    const order = state.orders.find((o) => o.id === invoice.orderId);
    if (order) {
      order.status = "dispatched";
      order.updatedAt = now;
    }
  }

  appendAudit(
    state,
    actor,
    "INVOICE_DISPATCHED",
    "invoice",
    invoice.id,
    `Dispatched ${invoice.invoiceNumber}, stock deducted`
  );

  saveState(state);
  return invoice;
}

export function cancelInvoiceWithCreditNote(
  invoiceId: string,
  reason: string,
  actor: Actor
) {
  const state = loadState();
  const invoice = state.invoices.find((i) => i.id === invoiceId);
  if (!invoice) throw new Error("Invoice not found");
  if (invoice.status === "cancelled") {
    throw new Error("Invoice is already cancelled");
  }

  const now = new Date().toISOString();
  const wasDispatched = invoice.status === "dispatched";

  if (wasDispatched) {
    const balances = computeStockBalances(state);
    for (const line of invoice.lines) {
      const bal = balances.find((b) => b.itemId === line.itemId);
      state.stockLedger.push({
        id: randomUUID(),
        itemId: line.itemId,
        movementType: "credit_note_return",
        qtyDelta: line.qty,
        unitCostPaisa: bal?.weightedAvgCostPaisa ?? 0,
        sourceType: "credit_note",
        sourceId: invoice.id,
        sourceRef: invoice.invoiceNumber,
        batchNo: null,
        expiryDate: null,
        notes: `Stock reversed on credit note for ${invoice.invoiceNumber}`,
        createdAt: now,
      });
    }
  }

  const creditNote = {
    id: randomUUID(),
    creditNoteNumber: `CN/${state.settings.financialYear}/${String(
      state.creditNotes.length + 1
    ).padStart(4, "0")}`,
    invoiceId: invoice.id,
    reason,
    totalPaisa: invoice.totalPaisa,
    createdAt: now,
  };

  invoice.status = "cancelled";
  state.creditNotes.unshift(creditNote);

  appendAudit(
    state,
    actor,
    "INVOICE_CANCELLED_CREDIT_NOTE",
    "credit_note",
    creditNote.id,
    `Cancelled ${invoice.invoiceNumber} via ${creditNote.creditNoteNumber}: ${reason}`
  );

  saveState(state);
  return creditNote;
}

export function recordPayment(
  input: {
    customerId: string;
    invoiceId?: string;
    amountPaisa: number;
    paymentMode: "cash" | "upi" | "bank_transfer" | "cheque";
    reference?: string;
    paymentDate?: string;
  },
  actor: Actor
): Payment {
  const state = loadState();
  const now = new Date().toISOString();
  const payment: Payment = {
    id: randomUUID(),
    paymentNumber: `PAY/${state.settings.financialYear}/${String(
      state.payments.length + 1
    ).padStart(4, "0")}`,
    customerId: input.customerId,
    invoiceId: input.invoiceId ?? null,
    amountPaisa: input.amountPaisa,
    paymentMode: input.paymentMode,
    reference: input.reference ?? null,
    paymentDate: input.paymentDate ?? now.slice(0, 10),
    createdAt: now,
  };

  state.payments.unshift(payment);
  appendAudit(
    state,
    actor,
    "PAYMENT_RECORDED",
    "payment",
    payment.id,
    `Recorded ${payment.paymentNumber} (${payment.amountPaisa} paisa via ${payment.paymentMode})`
  );
  saveState(state);
  return payment;
}

export interface CustomerOutstandingSummary {
  customerId: string;
  customerName: string;
  customerType: "retailer" | "distributor";
  stateName: string;
  invoicedPaisa: number;
  paidPaisa: number;
  outstandingPaisa: number;
  bucket0to30Paisa: number;
  bucket31to60Paisa: number;
  bucket60PlusPaisa: number;
}

export function computeCustomerOutstanding(
  state: ErpState
): CustomerOutstandingSummary[] {
  const today = Date.now();
  return state.customers.map((c) => {
    const custInvoices = state.invoices.filter(
      (inv) => inv.customerId === c.id && inv.status !== "cancelled"
    );
    const custPayments = state.payments.filter((p) => p.customerId === c.id);

    const invoicedPaisa = custInvoices.reduce((s, inv) => s + inv.totalPaisa, 0);
    const paidPaisa = custPayments.reduce((s, p) => s + p.amountPaisa, 0);
    const outstandingPaisa = Math.max(0, invoicedPaisa - paidPaisa);

    // Simple FIFO ageing across active invoices
    let remainingPaid = paidPaisa;
    let bucket0to30Paisa = 0;
    let bucket31to60Paisa = 0;
    let bucket60PlusPaisa = 0;

    const sortedInv = [...custInvoices].sort((a, b) =>
      a.invoiceDate.localeCompare(b.invoiceDate)
    );
    for (const inv of sortedInv) {
      const unpaid = Math.max(0, inv.totalPaisa - remainingPaid);
      remainingPaid = Math.max(0, remainingPaid - inv.totalPaisa);
      if (unpaid > 0) {
        const ageDays = Math.floor(
          (today - new Date(inv.invoiceDate).getTime()) / (1000 * 60 * 60 * 24)
        );
        if (ageDays <= 30) bucket0to30Paisa += unpaid;
        else if (ageDays <= 60) bucket31to60Paisa += unpaid;
        else bucket60PlusPaisa += unpaid;
      }
    }

    return {
      customerId: c.id,
      customerName: c.name,
      customerType: c.customerType,
      stateName: c.stateName,
      invoicedPaisa,
      paidPaisa,
      outstandingPaisa,
      bucket0to30Paisa,
      bucket31to60Paisa,
      bucket60PlusPaisa,
    };
  });
}
