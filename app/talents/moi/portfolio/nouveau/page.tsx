import { redirect } from "next/navigation";
import { PortfolioForm } from "@/components/talents/forms";
import { loadCategories, loadSkills } from "@/lib/talents/queries";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function NewPortfolioPage() {
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) redirect("/connexion?next=/talents/moi/portfolio/nouveau");
  const [categories, skills] = await Promise.all([loadCategories(), loadSkills()]);
  return (
    <>
      <header className="space-head">
        <div>
          <h1>Nouvelle réalisation</h1>
          <p>Un projet terminé, montré avec ses images : c&apos;est ce que les clients regardent avant de vous écrire.</p>
        </div>
      </header>
      <PortfolioForm categories={categories.filter((item) => item.active)} skills={skills} />
    </>
  );
}
