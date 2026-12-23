import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/AdminNav";
import { pendingWork } from "@/lib/admin/dashboard";

export async function AdminShell({ children }: { children: ReactNode }) {
  const pending = await pendingWork();
  return (
    <div className="admin-shell">
      <AdminNav pending={pending} />
      <main className="admin-main">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
