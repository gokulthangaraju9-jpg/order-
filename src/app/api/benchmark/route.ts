import { NextResponse } from "next/server";
import {
  approveAndInvoiceOrder,
  computeCustomerOutstanding,
  computeStockBalances,
  createOrder,
  dispatchInvoice,
  recordPayment,
  recordProductionRun,
  recordPurchase,
  resetState,
} from "@/lib/store/erpStore";
import { BOM_IDS, CUSTOMER_IDS, ITEM_IDS, SUPPLIER_IDS } from "@/lib/store/seedData";

/**
 * Executes Section 5 Benchmark Scenario end-to-end on fresh seed data.
 */
export async function POST() {
  try {
    resetState({ name: "Benchmark Runner", role: "admin" });

    // Step 1: Purchase 60 kg flour at Rs 45/kg
    recordPurchase(
      {
        supplierId: SUPPLIER_IDS.CAUVERY_AGRO,
        invoiceNumber: "CAM/2026/088",
        notes: "Section 5 Step 1: 60 kg flour @ Rs 45/kg",
        lines: [
          {
            itemId: ITEM_IDS.FLOUR,
            qty: 60,
            unitRatePaisa: 4500,
            batchNo: "FLR-2026-01",
            expiryDate: "2027-09-30",
          },
        ],
      },
      { name: "Production Supervisor", role: "production" }
    );

    // Step 2, 3 & 8: Production run of Murukku 200 g
    // 40 kg flour, 10.5 L oil (+5%), 1.2 kg spice, 188 good pkts (-6%), 6 pouches damaged, 9 cartons
    // Plus Labour Rs 1,200 + Gas/Power Rs 600
    recordProductionRun(
      {
        bomId: BOM_IDS.MURUKKU_200G,
        batches: 1,
        actualGoodQty: 188,
        labourCostPaisa: 120000,
        overheadCostPaisa: 60000,
        notes: "Section 5 Steps 2, 3 & 8 benchmark batch",
        materials: [
          { itemId: ITEM_IDS.FLOUR, actualQty: 40, damagedQty: 0 },
          { itemId: ITEM_IDS.OIL, actualQty: 10.5, damagedQty: 0 },
          { itemId: ITEM_IDS.SPICE, actualQty: 1.2, damagedQty: 0 },
          { itemId: ITEM_IDS.POUCH_200G, actualQty: 188, damagedQty: 6 },
          { itemId: ITEM_IDS.CARTON, actualQty: 9, damagedQty: 0 },
        ],
      },
      { name: "Production Supervisor", role: "production" }
    );

    // Step 4: Salesman A places order for Retailer A (Tamil Nadu): 150 packets
    const orderA = createOrder(
      {
        customerId: CUSTOMER_IDS.RETAILER_A,
        salesmanName: "Salesman A",
        notes: "Section 5 Step 4: Retailer A order",
        lines: [{ itemId: ITEM_IDS.MURUKKU_200G, qty: 150 }],
      },
      { name: "Salesman A", role: "salesman" }
    );

    // Step 5: Admin approves, raises GST invoice (CGST + SGST), records dispatch
    const { invoice: invoiceA } = approveAndInvoiceOrder(orderA.id, {
      name: "Factory Admin",
      role: "admin",
    });
    dispatchInvoice(invoiceA.id, { name: "Factory Admin", role: "admin" });

    // Step 6: Salesman B places order for Distributor B (Karnataka): 120 packets
    // (Remains submitted with 32-packet shortage flagged when Admin checks stock!)
    createOrder(
      {
        customerId: CUSTOMER_IDS.DISTRIBUTOR_B,
        salesmanName: "Salesman B",
        notes: "Section 5 Step 6: Distributor B order (32 pkts shortage)",
        lines: [{ itemId: ITEM_IDS.MURUKKU_200G, qty: 120 }],
      },
      { name: "Salesman B", role: "salesman" }
    );

    // Step 7: Record payment of Rs 4,000 from Retailer A
    const finalState = (() => {
      recordPayment(
        {
          customerId: CUSTOMER_IDS.RETAILER_A,
          invoiceId: invoiceA.id,
          amountPaisa: 400000,
          paymentMode: "upi",
          reference: "UPI-REF-88421",
        },
        { name: "Factory Admin", role: "admin" }
      );
      return null;
    })();
    void finalState;

    const { loadState } = await import("@/lib/store/erpStore");
    const state = loadState();
    return NextResponse.json({
      state,
      stockBalances: computeStockBalances(state),
      customerOutstanding: computeCustomerOutstanding(state),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Benchmark run failed" },
      { status: 500 }
    );
  }
}
