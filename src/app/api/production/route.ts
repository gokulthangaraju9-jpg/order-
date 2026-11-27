import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordProductionRun } from "@/lib/store/erpStore";
import {
  forbiddenResponse,
  hasPermission,
  resolveRequestActor,
} from "@/lib/auth/rbac";

const ProductionRunSchema = z.object({
  bomId: z.string().min(1),
  batches: z.number().positive(),
  actualGoodQty: z.number().nonnegative(),
  labourCostPaisa: z.number().int().nonnegative(),
  overheadCostPaisa: z.number().int().nonnegative(),
  runDate: z.string().optional(),
  notes: z.string().optional(),
  actor: z
    .object({
      name: z.string(),
      role: z.enum(["salesman", "admin", "production", "auditor", "owner"]),
    })
    .optional(),
  materials: z.array(
    z.object({
      itemId: z.string().min(1),
      actualQty: z.number().nonnegative(),
      damagedQty: z.number().nonnegative().optional(),
    })
  ),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = ProductionRunSchema.parse(await req.json());
    const actor = await resolveRequestActor(req, parsed.actor ?? { name: "Production Supervisor", role: "production" });
    if (!hasPermission(actor.role, "production:write")) {
      return forbiddenResponse(actor.role, "production:write");
    }
    const run = recordProductionRun(parsed, actor);
    return NextResponse.json({ run }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record production run" },
      { status: 400 }
    );
  }
}
