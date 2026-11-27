import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createOrder } from "@/lib/store/erpStore";
import {
  forbiddenResponse,
  hasPermission,
  resolveRequestActor,
} from "@/lib/auth/rbac";

const OrderSchema = z.object({
  customerId: z.string().min(1),
  salesmanName: z.string().min(1),
  orderDate: z.string().optional(),
  offlineClientId: z.string().optional(),
  notes: z.string().optional(),
  actor: z
    .object({
      name: z.string(),
      role: z.enum(["salesman", "admin", "production", "auditor", "owner"]),
    })
    .optional(),
  lines: z
    .array(
      z.object({
        itemId: z.string().min(1),
        qty: z.number().positive(),
        unitPricePaisa: z.number().int().nonnegative().optional(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = OrderSchema.parse(await req.json());
    const actor = await resolveRequestActor(req, parsed.actor ?? { name: parsed.salesmanName, role: "salesman" });
    if (!hasPermission(actor.role, "orders:create")) {
      return forbiddenResponse(actor.role, "orders:create");
    }
    const order = createOrder(parsed, actor);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid order payload" },
      { status: 400 }
    );
  }
}
