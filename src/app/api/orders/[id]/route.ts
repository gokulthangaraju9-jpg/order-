import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { approveAndInvoiceOrder, rejectOrder } from "@/lib/store/erpStore";
import {
  forbiddenResponse,
  hasPermission,
  resolveRequestActor,
} from "@/lib/auth/rbac";

const ActionSchema = z.object({
  action: z.enum(["approve_invoice", "reject"]),
  reason: z.string().optional(),
  editLines: z
    .array(
      z.object({
        itemId: z.string().min(1),
        qty: z.number().positive(),
        unitPricePaisa: z.number().int().nonnegative(),
      })
    )
    .optional(),
  actor: z
    .object({
      name: z.string(),
      role: z.enum(["salesman", "admin", "production", "auditor", "owner"]),
    })
    .optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = ActionSchema.parse(await req.json());
    const actor = await resolveRequestActor(req, parsed.actor ?? { name: "Factory Admin", role: "admin" });
    if (!hasPermission(actor.role, "orders:approve_reject")) {
      return forbiddenResponse(actor.role, "orders:approve_reject");
    }

    if (parsed.action === "approve_invoice") {
      const result = approveAndInvoiceOrder(id, actor, {
        editLines: parsed.editLines,
      });
      return NextResponse.json(result);
    }

    const order = rejectOrder(id, parsed.reason ?? "Rejected by admin", actor);
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 400 }
    );
  }
}
