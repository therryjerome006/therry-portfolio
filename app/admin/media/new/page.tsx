import { MediaEditor } from "@/components/admin/MediaEditor";
import { requireAdmin } from "@/lib/auth/session";

export default async function NewMediaPage() {
  await requireAdmin();
  return (
    <div>
      <div className="">
        <h1 className="text-3xl font-bold text-ink">Nouvelle publication</h1>
      </div>
      <div className="mt-6">
        <MediaEditor />
      </div>
    </div>
  );
}
