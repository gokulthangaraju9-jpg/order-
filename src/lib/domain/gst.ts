import { Paisa } from "./money";

export interface GstLineInput {
  qty: number;
  unitPricePaisa: Paisa;
  gstRateBps: number; // e.g. 500 for 5%
  isInterstate: boolean;
}

export interface GstLineResult {
  taxablePaisa: Paisa;
  cgstPaisa: Paisa;
  sgstPaisa: Paisa;
  igstPaisa: Paisa;
  totalTaxPaisa: Paisa;
  totalPaisa: Paisa;
}

/**
 * Computes GST for a single invoice line in integer paisa.
 * Intrastate (same state code as factory) splits tax 50/50 into CGST + SGST.
 * Interstate (different state code) applies 100% IGST.
 */
export function computeGstLine(input: GstLineInput): GstLineResult {
  const taxablePaisa = Math.round(input.qty * input.unitPricePaisa);
  const totalTaxPaisa = Math.round((taxablePaisa * input.gstRateBps) / 10000);

  if (input.isInterstate) {
    return {
      taxablePaisa,
      cgstPaisa: 0,
      sgstPaisa: 0,
      igstPaisa: totalTaxPaisa,
      totalTaxPaisa,
      totalPaisa: taxablePaisa + totalTaxPaisa,
    };
  }

  const cgstPaisa = Math.floor(totalTaxPaisa / 2);
  const sgstPaisa = totalTaxPaisa - cgstPaisa;

  return {
    taxablePaisa,
    cgstPaisa,
    sgstPaisa,
    igstPaisa: 0,
    totalTaxPaisa,
    totalPaisa: taxablePaisa + totalTaxPaisa,
  };
}

export function isInterstateSupply(factoryStateCode: string, customerStateCode: string): boolean {
  return factoryStateCode.trim() !== customerStateCode.trim();
}
