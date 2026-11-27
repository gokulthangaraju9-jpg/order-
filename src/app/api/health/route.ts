import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  let dbConnected = false;

  if (supabaseConfigured) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { error } = await admin.from("factory_settings").select("id").limit(1);
      dbConnected = !error;
    }
  }

  return NextResponse.json({
    status: "ok",
    databaseMode: supabaseConfigured ? "supabase-postgres" : "local-demo",
    supabaseConfigured,
    supabaseConnected: dbConnected,
    endpoints: [
      { method: "GET", path: "/api/health", access: "public" },
      { method: "GET", path: "/api/state", access: "all authenticated roles" },
      { method: "POST", path: "/api/state", access: "admin, owner (reset seed)" },
      { method: "POST", path: "/api/benchmark", access: "admin, owner (run Sec. 5)" },
      { method: "POST", path: "/api/purchases", access: "production, admin, owner" },
      { method: "POST", path: "/api/production", access: "production, admin, owner" },
      { method: "POST", path: "/api/orders", access: "salesman, admin, owner" },
      { method: "PATCH", path: "/api/orders/[id]", access: "admin, owner" },
      { method: "POST", path: "/api/invoices/[id]", access: "admin, owner" },
      { method: "POST", path: "/api/payments", access: "admin, owner" },
    ],
  });
}
