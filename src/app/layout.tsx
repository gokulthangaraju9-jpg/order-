import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kaveri Snacks ERP — Order-to-Audit System",
  description:
    "Order-to-Audit System for a Small Food Manufacturer: Mobile Sales Orders, GST Billing, BOM Production Variance, Ledger Inventory & Auditor Reports.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
