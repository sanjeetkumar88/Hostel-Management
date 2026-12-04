import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hostel Management — Residential Operations & Resident Portal",
  description:
    "Reliable bed inventory, resident lifecycle, recurring billing, and transparent ledger management for hostels and PGs.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
