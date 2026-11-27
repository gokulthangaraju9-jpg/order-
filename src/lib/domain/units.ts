export type Unit = "kg" | "g" | "litre" | "ml" | "piece" | "packet" | "carton";

export function roundQty(qty: number): number {
  return Math.round(qty * 10000) / 10000;
}

/**
 * Converts physical quantities across compatible food-factory units:
 * - Mass: kg <-> g
 * - Volume: litre <-> ml
 * - Count/Packaging: packet <-> carton (using packetsPerCarton), piece <-> piece
 */
export function convertUnit(
  qty: number,
  from: Unit,
  to: Unit,
  packetsPerCarton = 20
): number {
  if (from === to) return roundQty(qty);

  // Mass
  if (from === "kg" && to === "g") return roundQty(qty * 1000);
  if (from === "g" && to === "kg") return roundQty(qty / 1000);

  // Volume
  if (from === "litre" && to === "ml") return roundQty(qty * 1000);
  if (from === "ml" && to === "litre") return roundQty(qty / 1000);

  // Packaging cartons <-> packets
  if (from === "carton" && to === "packet") return roundQty(qty * packetsPerCarton);
  if (from === "packet" && to === "carton") return roundQty(qty / packetsPerCarton);

  throw new Error(`Incompatible unit conversion from "${from}" to "${to}"`);
}
