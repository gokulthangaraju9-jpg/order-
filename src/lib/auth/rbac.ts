import { NextRequest, NextResponse } from "next/server";
import { Role } from "../types";
import { createSupabaseServerClient } from "../supabase/server";
import { isSupabaseConfigured } from "../supabase/config";

export type Permission =
  | "purchases:write"
  | "production:write"
  | "orders:create"
  | "orders:approve_reject"
  | "invoices:dispatch_cancel"
  | "payments:write"
  | "system:reset";

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  salesman: ["orders:create"],
  production: ["purchases:write", "production:write"],
  admin: [
    "purchases:write",
    "production:write",
    "orders:create",
    "orders:approve_reject",
    "invoices:dispatch_cancel",
    "payments:write",
    "system:reset",
  ],
  owner: [
    "purchases:write",
    "production:write",
    "orders:create",
    "orders:approve_reject",
    "invoices:dispatch_cancel",
    "payments:write",
    "system:reset",
  ],
  auditor: [], // Strictly read-only
};

export interface ResolvedActor {
  name: string;
  role: Role;
}

export async function resolveRequestActor(
  req: NextRequest,
  fallbackActor?: { name?: string; role?: Role }
): Promise<ResolvedActor> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const appRole = user.app_metadata?.role as Role | undefined;
        return {
          name: (user.user_metadata?.full_name as string) || user.email || "User",
          role: appRole ?? "salesman",
        };
      }
    }
  }

  const headerRole = req.headers.get("x-user-role") as Role | null;
  const headerName = req.headers.get("x-user-name");
  const role = headerRole ?? fallbackActor?.role ?? "admin";
  const name = headerName ?? fallbackActor?.name ?? role;

  return { name, role };
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function forbiddenResponse(role: Role, permission: Permission) {
  return NextResponse.json(
    {
      error: `Forbidden: role "${role}" does not have "${permission}" access.`,
    },
    { status: 403 }
  );
}
