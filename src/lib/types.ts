import { Unit } from "./domain/units";
import { Paisa } from "./domain/money";

export type Role = "salesman" | "admin" | "production" | "auditor" | "owner";

export type ItemCategory = "raw_material" | "packaging" | "finished_good";

export interface FactorySettings {
  id: string;
  factoryName: string;
  gstin: string;
  stateName: string;
  stateCode: string;
  address: string;
  financialYear: string;
  varianceTolerancePct: number;
  costingMethod: "weighted_average" | "fifo" | "last_price";
  overheadRule: string;
}

export interface Item {
  id: string;
  sku: string;
  name: string;
  category: ItemCategory;
  baseUnit: Unit;
  packSizeGrams: number | null;
  packetsPerCarton: number | null;
  hsnCode: string;
  gstRateBps: number;
  sellingPricePaisa: Paisa;
  standardCostPaisa: Paisa;
  reorderLevel: number;
  isActive: boolean;
}

export interface BomLine {
  id: string;
  bomId: string;
  materialItemId: string;
  qtyPerBatch: number;
  unit: Unit;
}

export interface Bom {
  id: string;
  finishedItemId: string;
  version: number;
  batchName: string;
  expectedYieldQty: number;
  isActive: boolean;
  lines: BomLine[];
}

export interface Supplier {
  id: string;
  name: string;
  gstin: string | null;
  stateName: string;
  stateCode: string;
  phone: string | null;
}

export interface Customer {
  id: string;
  name: string;
  customerType: "retailer" | "distributor";
  gstin: string | null;
  stateName: string;
  stateCode: string;
  phone: string | null;
  email: string | null;
  address: string | null;
}

export interface PurchaseLine {
  id: string;
  itemId: string;
  qty: number;
  unit: Unit;
  unitRatePaisa: Paisa;
  lineTotalPaisa: Paisa;
  batchNo: string | null;
  expiryDate: string | null;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  invoiceNumber: string | null;
  purchaseDate: string;
  totalPaisa: Paisa;
  notes: string | null;
  lines: PurchaseLine[];
  createdAt: string;
}

export interface ProductionRunMaterial {
  id: string;
  itemId: string;
  plannedQty: number;
  actualQty: number;
  damagedQty: number;
  unit: Unit;
  variancePct: number;
  flagged: boolean;
  unitCostPaisa: Paisa;
  lineCostPaisa: Paisa;
}

export interface ProductionRun {
  id: string;
  runNumber: string;
  bomId: string;
  finishedItemId: string;
  batches: number;
  plannedYieldQty: number;
  actualGoodQty: number;
  yieldVariancePct: number;
  yieldFlagged: boolean;
  labourCostPaisa: Paisa;
  overheadCostPaisa: Paisa;
  materialCostPaisa: Paisa;
  totalCostPaisa: Paisa;
  costPerPacketPaisa: Paisa;
  status: "draft" | "completed";
  runDate: string;
  notes: string | null;
  materials: ProductionRunMaterial[];
  createdAt: string;
}

export type OrderStatus = "submitted" | "approved" | "rejected" | "invoiced" | "dispatched";

export interface OrderLine {
  id: string;
  itemId: string;
  qty: number;
  unitPricePaisa: Paisa;
  lineTotalPaisa: Paisa;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  salesmanId: string;
  salesmanName: string;
  status: OrderStatus;
  orderDate: string;
  offlineClientId: string | null;
  notes: string | null;
  lines: OrderLine[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLine {
  id: string;
  itemId: string;
  hsnCode: string;
  qty: number;
  unitPricePaisa: Paisa;
  gstRateBps: number;
  taxablePaisa: Paisa;
  cgstPaisa: Paisa;
  sgstPaisa: Paisa;
  igstPaisa: Paisa;
  totalPaisa: Paisa;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  financialYear: string;
  orderId: string | null;
  customerId: string;
  placeOfSupplyState: string;
  placeOfSupplyCode: string;
  isInterstate: boolean;
  taxablePaisa: Paisa;
  cgstPaisa: Paisa;
  sgstPaisa: Paisa;
  igstPaisa: Paisa;
  totalPaisa: Paisa;
  status: "posted" | "dispatched" | "cancelled";
  invoiceDate: string;
  dispatchedAt: string | null;
  lines: InvoiceLine[];
  createdAt: string;
}

export interface CreditNote {
  id: string;
  creditNoteNumber: string;
  invoiceId: string;
  reason: string;
  totalPaisa: Paisa;
  createdAt: string;
}

export interface Payment {
  id: string;
  paymentNumber: string;
  customerId: string;
  invoiceId: string | null;
  amountPaisa: Paisa;
  paymentMode: "cash" | "upi" | "bank_transfer" | "cheque";
  reference: string | null;
  paymentDate: string;
  createdAt: string;
}

export type MovementType =
  | "opening"
  | "purchase"
  | "production_issue"
  | "production_output"
  | "production_scrap"
  | "dispatch"
  | "adjustment"
  | "credit_note_return";

export interface StockLedgerEntry {
  id: string;
  itemId: string;
  movementType: MovementType;
  qtyDelta: number;
  unitCostPaisa: Paisa;
  sourceType: string;
  sourceId: string | null;
  sourceRef: string;
  batchNo: string | null;
  expiryDate: string | null;
  notes: string | null;
  createdAt: string;
}

export interface StockBalance {
  itemId: string;
  sku: string;
  name: string;
  category: ItemCategory;
  baseUnit: Unit;
  reorderLevel: number;
  openingQty: number;
  receiptsQty: number;
  issuesQty: number;
  adjustmentQty: number;
  closingQty: number;
  weightedAvgCostPaisa: Paisa;
  isLowStock: boolean;
}

export interface AuditLog {
  id: string;
  actorName: string;
  actorRole: Role;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}
