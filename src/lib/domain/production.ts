import { Paisa } from "./money";

export function computeVariancePct(planned: number, actual: number): number {
  if (planned === 0) return actual === 0 ? 0 : 100;
  const pct = ((actual - planned) / planned) * 100;
  return Math.round(pct * 100) / 100;
}

export function isVarianceFlagged(variancePct: number, tolerancePct = 3): boolean {
  return Math.abs(variancePct) > tolerancePct;
}

export interface LedgerCostEntry {
  movementType: string;
  qtyDelta: number;
  unitCostPaisa: Paisa;
}

/**
 * Computes weighted average unit cost in paisa from opening & purchase receipts.
 */
export function computeWeightedAverageUnitCostPaisa(entries: LedgerCostEntry[]): Paisa {
  let totalQty = 0;
  let totalValue = 0;

  for (const e of entries) {
    if (e.movementType === "opening" || e.movementType === "purchase") {
      if (e.qtyDelta > 0) {
        totalQty += e.qtyDelta;
        totalValue += e.qtyDelta * e.unitCostPaisa;
      }
    }
  }

  if (totalQty <= 0) return 0;
  return Math.round(totalValue / totalQty);
}

export interface MaterialCostLine {
  actualQty: number;
  damagedQty: number;
  unitCostPaisa: Paisa;
}

export interface RunCostResult {
  materialCostPaisa: Paisa;
  labourCostPaisa: Paisa;
  overheadCostPaisa: Paisa;
  totalCostPaisa: Paisa;
  costPerPacketPaisa: Paisa;
}

export function computeRunCosting(params: {
  materials: MaterialCostLine[];
  labourCostPaisa: Paisa;
  overheadCostPaisa: Paisa;
  actualGoodQty: number;
}): RunCostResult {
  const materialCostPaisa = params.materials.reduce((sum, m) => {
    const consumedQty = m.actualQty + m.damagedQty;
    return sum + Math.round(consumedQty * m.unitCostPaisa);
  }, 0);

  const totalCostPaisa =
    materialCostPaisa + params.labourCostPaisa + params.overheadCostPaisa;

  const costPerPacketPaisa =
    params.actualGoodQty > 0
      ? Math.round(totalCostPaisa / params.actualGoodQty)
      : 0;

  return {
    materialCostPaisa,
    labourCostPaisa: params.labourCostPaisa,
    overheadCostPaisa: params.overheadCostPaisa,
    totalCostPaisa,
    costPerPacketPaisa,
  };
}
