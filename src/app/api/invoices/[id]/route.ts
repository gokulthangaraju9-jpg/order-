import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  cancelInvoiceWithCreditNote,
  dispatchInvoice,
} from "@/lib/store/erpStore";
import {
  forbiddenResponse,
  hasPermission,
  resolveRequestActor,
} from "@/lib/auth/rbac";

const InvoiceActionSchema = z.object({
  action: z.enum(["dispatch", "cancel"]),
  reason: z.string().optional(),
  actor: z
    .object({
      name: z.string(),
      role: z.enum(["salesman", "admin", "production", "auditor", "owner"]),
    })
    .optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = InvoiceActionSchema.parse(await req.json());
    const actor = await resolveRequestActor(req, parsed.actor ?? { name: "Factory Admin", role: "admin" });
    if (!hasPermission(actor.role, "invoices:dispatch_cancel")) {
      return forbiddenResponse(actor.role, "invoices:dispatch_cancel");
    }

    if (parsed.action === "dispatch") {
      const invoice = dispatchInvoice(id, actor);
      return NextResponse.json({ invoice });
    }

    const creditNote = cancelInvoiceWithCreditNote(
      id,
      parsed.reason ?? "Cancelled by admin",
      actor
    );
    return NextResponse.json({ creditNote });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invoice action failed" },
      { status: 400 }
    );
  }
}
