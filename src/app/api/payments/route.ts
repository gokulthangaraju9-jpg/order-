import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordPayment } from "@/lib/store/erpStore";
import {
  forbiddenResponse,
  hasPermission,
  resolveRequestActor,
} from "@/lib/auth/rbac";

const PaymentSchema = z.object({
  customerId: z.string().min(1),
  invoiceId: z.string().optional(),
  amountPaisa: z.number().int().positive(),
  paymentMode: z.enum(["cash", "upi", "bank_transfer", "cheque"]),
  reference: z.string().optional(),
  paymentDate: z.string().optional(),
  actor: z
    .object({
      name: z.string(),
      role: z.enum(["salesman", "admin", "production", "auditor", "owner"]),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = PaymentSchema.parse(await req.json());
    const actor = await resolveRequestActor(req, parsed.actor ?? { name: "Factory Admin", role: "admin" });
    if (!hasPermission(actor.role, "payments:write")) {
      return forbiddenResponse(actor.role, "payments:write");
    }
    const payment = recordPayment(parsed, actor);
    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record payment" },
      { status: 400 }
    );
  }
}
