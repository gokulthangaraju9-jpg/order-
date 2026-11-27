import { describe, expect, it } from "vitest";
import { allocateProportionally, formatINR, paisaToRupees, rupeesToPaisa } from "../money";
import { convertUnit } from "../units";
import { computeGstLine, isInterstateSupply } from "../gst";
import {
  computeRunCosting,
  computeVariancePct,
  computeWeightedAverageUnitCostPaisa,
  isVarianceFlagged,
} from "../production";

describe("Money & Unit Conversions", () => {
  it("converts rupees to integer paisa without float drift", () => {
    expect(rupeesToPaisa(50)).toBe(5000);
    expect(rupeesToPaisa(2.5)).toBe(250);
    expect(rupeesToPaisa(187.5)).toBe(18750);
    expect(paisaToRupees(787500)).toBe(7875);
    expect(formatINR(18750)).toContain("187.50");
  });

  it("allocates paisa proportionally with exact sum", () => {
    const parts = allocateProportionally(1000, [1, 1, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(1000);
    expect(parts).toEqual([334, 333, 333]);
  });

  it("converts kg/g, litre/ml, and carton/packet accurately", () => {
    expect(convertUnit(1.2, "kg", "g")).toBe(1200);
    expect(convertUnit(500, "g", "kg")).toBe(0.5);
    expect(convertUnit(10.5, "litre", "ml")).toBe(10500);
    expect(convertUnit(9, "carton", "packet", 20)).toBe(180);
    expect(convertUnit(200, "packet", "carton", 20)).toBe(10);
  });
});

describe("Section 5 Benchmark Verification", () => {
  it("computes GST intrastate (Tamil Nadu) and interstate (Karnataka) correctly", () => {
    const tnInterstate = isInterstateSupply("33", "33");
    expect(tnInterstate).toBe(false);

    const retailerA = computeGstLine({
      qty: 150,
      unitPricePaisa: 5000, // Rs 50
      gstRateBps: 500, // 5%
      isInterstate: tnInterstate,
    });
    expect(retailerA.taxablePaisa).toBe(750000); // Rs 7,500
    expect(retailerA.cgstPaisa).toBe(18750); // Rs 187.50
    expect(retailerA.sgstPaisa).toBe(18750); // Rs 187.50
    expect(retailerA.igstPaisa).toBe(0);
    expect(retailerA.totalPaisa).toBe(787500); // Rs 7,875

    const kaInterstate = isInterstateSupply("33", "29");
    expect(kaInterstate).toBe(true);

    const distB = computeGstLine({
      qty: 120,
      unitPricePaisa: 5000,
      gstRateBps: 500,
      isInterstate: kaInterstate,
    });
    expect(distB.taxablePaisa).toBe(600000); // Rs 6,000
    expect(distB.cgstPaisa).toBe(0);
    expect(distB.sgstPaisa).toBe(0);
    expect(distB.igstPaisa).toBe(30000); // Rs 300
    expect(distB.totalPaisa).toBe(630000); // Rs 6,300
  });

  it("computes production variance, weighted-average cost, and closing stock", () => {
    // Yield variance: 188 actual vs 200 expected = -6%
    const yieldVar = computeVariancePct(200, 188);
    expect(yieldVar).toBe(-6);
    expect(isVarianceFlagged(yieldVar, 3)).toBe(true);

    // Oil variance: 10.5 actual vs 10 planned = +5%
    const oilVar = computeVariancePct(10, 10.5);
    expect(oilVar).toBe(5);
    expect(isVarianceFlagged(oilVar, 3)).toBe(true);

    // Flour weighted average rate: (100 * 4200 + 60 * 4500) / 160 = 4312.5 -> 4313 paisa
    const flourAvg = computeWeightedAverageUnitCostPaisa([
      { movementType: "opening", qtyDelta: 100, unitCostPaisa: 4200 },
      { movementType: "purchase", qtyDelta: 60, unitCostPaisa: 4500 },
    ]);
    expect(flourAvg).toBe(4313);

    // Run costing with 1200 labour + 600 overhead
    const costing = computeRunCosting({
      materials: [
        { actualQty: 40, damagedQty: 0, unitCostPaisa: flourAvg },
        { actualQty: 10.5, damagedQty: 0, unitCostPaisa: 14000 },
        { actualQty: 1.2, damagedQty: 0, unitCostPaisa: 20000 },
        { actualQty: 188, damagedQty: 6, unitCostPaisa: 250 },
        { actualQty: 9, damagedQty: 0, unitCostPaisa: 1500 },
      ],
      labourCostPaisa: 120000,
      overheadCostPaisa: 60000,
      actualGoodQty: 188,
    });

    // Material: 172520 + 147000 + 24000 + 48500 + 13500 = 405520 paisa (Rs 4,055.20)
    expect(costing.materialCostPaisa).toBe(405520);
    // Total: 405520 + 180000 = 585520 paisa (Rs 5,855.20)
    expect(costing.totalCostPaisa).toBe(585520);
    // Per packet: 585520 / 188 = 3114 paisa (Rs 31.14)
    expect(costing.costPerPacketPaisa).toBe(3114);
  });
});
