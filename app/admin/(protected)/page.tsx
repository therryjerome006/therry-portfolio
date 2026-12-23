import type { Metadata } from "next";
import { Dashboard } from "@/components/admin/Dashboard";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function AdminIndexPage() {
  await requireAdmin();
  return <Dashboard />;
}
