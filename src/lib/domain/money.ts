/**
 * Integer-paisa monetary arithmetic to prevent floating-point rounding drift.
 * 1 INR = 100 paisa.
 */

export type Paisa = number;

export function rupeesToPaisa(rupees: number): Paisa {
  if (!Number.isFinite(rupees)) {
    throw new Error(`Invalid rupee amount: ${rupees}`);
  }
  return Math.round(rupees * 100);
}

export function paisaToRupees(paisa: Paisa): number {
  return paisa / 100;
}

export function formatINR(paisa: Paisa, decimals = 2): string {
  const rupees = paisaToRupees(paisa);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(rupees);
}

/**
 * Allocates an integer paisa total across weights using the largest-remainder method
 * so the sum of parts strictly equals totalPaisa.
 */
export function allocateProportionally(totalPaisa: Paisa, weights: number[]): Paisa[] {
  if (weights.length === 0) return [];
  const totalWeight = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
  if (totalWeight <= 0) {
    return weights.map(() => 0);
  }

  const exact = weights.map((w) => (totalPaisa * Math.max(0, w)) / totalWeight);
  const floored = exact.map((v) => Math.floor(v));
  let remainder = totalPaisa - floored.reduce((acc, v) => acc + v, 0);

  const remainders = exact
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainders.length && remainder > 0; i++) {
    floored[remainders[i].idx] += 1;
    remainder -= 1;
  }

  return floored;
}
