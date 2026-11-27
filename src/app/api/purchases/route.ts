import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordPurchase } from "@/lib/store/erpStore";
import {
  forbiddenResponse,
  hasPermission,
  resolveRequestActor,
} from "@/lib/auth/rbac";

const PurchaseSchema = z.object({
  supplierId: z.string().min(1),
  invoiceNumber: z.string().optional(),
  purchaseDate: z.string().optional(),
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
        unitRatePaisa: z.number().int().nonnegative(),
        batchNo: z.string().optional(),
        expiryDate: z.string().optional(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = PurchaseSchema.parse(await req.json());
    const actor = await resolveRequestActor(req, parsed.actor ?? { name: "Production Supervisor", role: "production" });
    if (!hasPermission(actor.role, "purchases:write")) {
      return forbiddenResponse(actor.role, "purchases:write");
    }
    const purchase = recordPurchase(parsed, actor);
    return NextResponse.json({ purchase }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid purchase payload" },
      { status: 400 }
    );
  }
}
