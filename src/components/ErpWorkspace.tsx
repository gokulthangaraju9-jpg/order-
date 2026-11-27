"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Play,
  RotateCcw,
  Database,
  Smartphone,
  ShieldCheck,
  Factory,
  FileSpreadsheet,
  LayoutDashboard,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
} from "lucide-react";
import { ErpState } from "@/lib/store/seedData";
import { CustomerOutstandingSummary } from "@/lib/store/erpStore";
import { Role, StockBalance } from "@/lib/types";
import { SalesmanView } from "./RoleViews/SalesmanView";
import { AdminView } from "./RoleViews/AdminView";
import { ProductionView } from "./RoleViews/ProductionView";
import { AuditorView } from "./RoleViews/AuditorView";
import { OwnerView } from "./RoleViews/OwnerView";

interface ApiStateResponse {
  mode: "supabase" | "local-demo";
  state: ErpState;
  stockBalances: StockBalance[];
  customerOutstanding: CustomerOutstandingSummary[];
}

const ROLES: Array<{
  id: Role;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: "owner",
    label: "Owner",
    subtitle: "Executive Summary",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    id: "salesman",
    label: "Salesman",
    subtitle: "Mobile Field Orders",
    icon: <Smartphone className="h-4 w-4" />,
  },
  {
    id: "admin",
    label: "Factory Admin",
    subtitle: "Billing & Dispatch",
    icon: <ShieldCheck className="h-4 w-4" />,
  },
  {
    id: "production",
    label: "Production Floor",
    subtitle: "BOM & Variance",
    icon: <Factory className="h-4 w-4" />,
  },
  {
    id: "auditor",
    label: "Accountant / Auditor",
    subtitle: "Read-Only Reports",
    icon: <FileSpreadsheet className="h-4 w-4" />,
  },
];

export function ErpWorkspace() {
  const [role, setRole] = useState<Role>("owner");
  const [data, setData] = useState<ApiStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(
    null
  );
  const [runningBenchmark, setRunningBenchmark] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchState = useCallback(async () => {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load state");
    const json = (await res.json()) as ApiStateResponse;
    setData(json);
  }, []);

  useEffect(() => {
    fetchState()
      .catch((err) =>
        notify(err instanceof Error ? err.message : "Load error", true)
      )
      .finally(() => setLoading(false));
  }, [fetchState, notify]);

  const handleRunBenchmark = async () => {
    setRunningBenchmark(true);
    try {
      const res = await fetch("/api/benchmark", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Benchmark failed");
      setData((prev) => ({
        mode: prev?.mode ?? "local-demo",
        ...json,
      }));
      notify(
        "Section 5 Benchmark completed. All 9 steps posted to ledger and accounts."
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Benchmark error", true);
    } finally {
      setRunningBenchmark(false);
    }
  };

  const handleReset = async () => {
    try {
      const res = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actor: { name: "Admin", role: "admin" } }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Reset failed");
      setData((prev) => ({
        mode: prev?.mode ?? "local-demo",
        ...json,
      }));
      notify("Workspace reset to Section 5 opening seed data.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Reset failed", true);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7]">
        <div className="rounded-md border border-slate-200 bg-white px-5 py-3 text-xs font-medium text-slate-600">
          Initializing Kaveri Snacks Order-to-Audit ERP...
        </div>
      </div>
    );
  }

  const activeRoleMeta = ROLES.find((r) => r.id === role)!;

  return (
    <div className="flex min-h-screen bg-[#F4F5F7] text-slate-900">
      {/* Desktop Flat Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
        <div>
          {/* Brand Header */}
          <div className="border-b border-slate-200 px-4 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-xs font-bold tracking-tight text-white">
                TS
              </div>
              <div>
                <div className="text-sm font-semibold leading-tight text-slate-900">
                  Kaveri Snacks
                </div>
                <div className="text-[11px] text-slate-500">
                  Order-to-Audit ERP
                </div>
              </div>
            </div>
          </div>

          {/* Role Navigation */}
          <div className="px-3 py-4">
            <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Role Workspaces
            </div>
            <nav className="space-y-1">
              {ROLES.map((r) => {
                const active = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-transparent bg-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={active ? "text-white" : "text-slate-400"}
                    >
                      {r.icon}
                    </span>
                    <div>
                      <div className="text-xs font-semibold leading-tight">
                        {r.label}
                      </div>
                      <div
                        className={`text-[11px] ${
                          active ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {r.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Sidebar Footer: Factory & DB Info */}
        <div className="border-t border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-600">
          <div className="mb-2 flex items-center gap-1.5 font-medium text-slate-800">
            <Database className="h-3.5 w-3.5 text-slate-500" />
            {data.mode === "supabase" ? "Supabase Postgres" : "Local Seeded Store"}
          </div>
          <div className="font-mono text-[10px] text-slate-500">
            GSTIN: {data.state.settings.gstin}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            {data.state.settings.stateName} ({data.state.settings.stateCode}) · FY{" "}
            {data.state.settings.financialYear}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 border-r border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-sm font-semibold">Select Role</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-md border border-slate-200 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="space-y-1">
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRole(r.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-md border px-3 py-2 text-left text-xs font-medium ${
                    role === r.id
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {r.icon}
                  {r.label}
                </button>
              ))}
            </nav>
          </div>
          <div
            className="flex-1 bg-slate-900/20"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="rounded-md border border-slate-200 p-1.5 text-slate-700 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                  <span>{data.state.settings.factoryName}</span>
                  <span>/</span>
                  <span className="text-slate-900">{activeRoleMeta.label}</span>
                </div>
                <h1 className="text-base font-semibold tracking-tight text-slate-900">
                  {activeRoleMeta.subtitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={runningBenchmark}
                onClick={handleRunBenchmark}
                className="inline-flex items-center gap-1.5 rounded-md border border-blue-700 bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {runningBenchmark ? "Running..." : "Run Sec. 5 Benchmark"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Seed
              </button>
            </div>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="px-4 pt-4 sm:px-6">
            <div
              className={`flex items-center justify-between rounded-md border px-4 py-2.5 text-xs font-medium ${
                toast.isError
                  ? "border-red-300 bg-red-50 text-red-900"
                  : "border-emerald-300 bg-emerald-50 text-emerald-900"
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.isError ? (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{toast.msg}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-4 text-slate-500 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Role Screen */}
        <main className="flex-1 p-4 sm:p-6">
          {role === "owner" && (
            <OwnerView
              state={data.state}
              stockBalances={data.stockBalances}
              customerOutstanding={data.customerOutstanding}
            />
          )}
          {role === "salesman" && (
            <SalesmanView
              customers={data.state.customers}
              items={data.state.items}
              orders={data.state.orders}
              onRefresh={fetchState}
              notify={notify}
            />
          )}
          {role === "admin" && (
            <AdminView
              settings={data.state.settings}
              customers={data.state.customers}
              items={data.state.items}
              orders={data.state.orders}
              invoices={data.state.invoices}
              creditNotes={data.state.creditNotes}
              payments={data.state.payments}
              stockBalances={data.stockBalances}
              customerOutstanding={data.customerOutstanding}
              onRefresh={fetchState}
              notify={notify}
            />
          )}
          {role === "production" && (
            <ProductionView
              items={data.state.items}
              boms={data.state.boms}
              suppliers={data.state.suppliers}
              stockBalances={data.stockBalances}
              productionRuns={data.state.productionRuns}
              tolerancePct={data.state.settings.varianceTolerancePct}
              onRefresh={fetchState}
              notify={notify}
            />
          )}
          {role === "auditor" && (
            <AuditorView
              state={data.state}
              stockBalances={data.stockBalances}
              customerOutstanding={data.customerOutstanding}
            />
          )}
        </main>
      </div>
    </div>
  );
}
