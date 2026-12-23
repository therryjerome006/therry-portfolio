import { ActivityComposer } from "@/components/admin/ActivityComposer";
import { requireAdmin } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function NewActivityPage() {
  await requireAdmin();

  return (
    <div>
      <div className="">
        <h1 className="text-3xl font-bold text-ink">Nouvelle publication</h1>
      </div>
      <div className="mt-6">
        <ActivityComposer />
      </div>
    </div>
  );
}
