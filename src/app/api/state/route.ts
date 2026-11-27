import { NextRequest, NextResponse } from "next/server";
import {
  computeCustomerOutstanding,
  computeStockBalances,
  loadState,
  resetState,
} from "@/lib/store/erpStore";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  const state = loadState();
  const stockBalances = computeStockBalances(state);
  const customerOutstanding = computeCustomerOutstanding(state);
  return NextResponse.json({
    mode: isSupabaseConfigured() ? "supabase" : "local-demo",
    state,
    stockBalances,
    customerOutstanding,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const actor = body.actor ?? { name: "Admin", role: "admin" };
    const state = resetState(actor);
    return NextResponse.json({
      state,
      stockBalances: computeStockBalances(state),
      customerOutstanding: computeCustomerOutstanding(state),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reset state" },
      { status: 400 }
    );
  }
}
