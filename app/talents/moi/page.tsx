import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/talents/forms";
import { loadCategories, loadSkills } from "@/lib/talents/queries";
import { profileProgress } from "@/lib/talents/rules";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function MyTalentPage({ searchParams }: { searchParams: Promise<{ espace?: string; etat?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user || !supabase) redirect("/connexion?next=/talents/moi");
  const [categories, skills, profileResult, portfolioResult, memberResult] = await Promise.all([
    loadCategories(),
    loadSkills(),
    supabase.from("talent_profiles").select("display_name, title, bio, availability, languages, status, show_public").eq("user_id", user.id).maybeSingle(),
    supabase.from("portfolio_items").select("id").eq("user_id", user.id),
    supabase.from("profiles").select("username").eq("id", user.id).maybeSingle(),
  ]);
  const username = memberResult.data?.username ?? "";
  const profile = profileResult.data;
  const categoryLinks = profile ? (await supabase.from("talent_profile_categories").select("category_id").eq("user_id", user.id)).data ?? [] : [];
  const skillLinks = profile ? (await supabase.from("talent_skills").select("skill_id, level").eq("user_id", user.id)).data ?? [] : [];
  const progress = profileProgress({
    name: profile?.display_name ?? "",
    title: profile?.title ?? "",
    bio: profile?.bio ?? "",
    categories: categoryLinks.length,
    skills: skillLinks.length,
    availability: profile?.availability ?? "",
    languages: profile?.languages?.length ?? 0,
  });
  if (query.espace === "portfolio") redirect("/talents/moi/realisations");
  const percent = Math.round((progress.done / progress.total) * 100);
  return (
    <>
      <header className="space-head">
        <div>
          <h1>Mon profil professionnel</h1>
          <p>Le nom, le titre et la présentation que les clients voient en premier.</p>
        </div>
        {profile && username ? <Link href={`/talents/profil/${username}`} className="market-ghost">Voir ma vitrine</Link> : null}
      </header>
      {query.etat === "profil" ? <p className="space-note" role="status">Profil enregistré.</p> : null}
      <div className="space-progress">
        <div className="space-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Profil complété"><span style={{ width: `${percent}%` }} /></div>
        <p>Profil complété à {percent} %. {progress.missing.length > 0 ? `Il reste : ${progress.missing.join(", ")}.` : "Les éléments suivis sont remplis."}</p>
      </div>
      <ul className="space-next">
        <li><Link href="/talents/moi/vitrine"><strong>Vitrine et visibilité</strong><span>Ville, tarif, liens, contact, et qui voit quoi.</span></Link></li>
        <li><Link href="/talents/moi/realisations"><strong>Réalisations</strong><span>{portfolioResult.data?.length ?? 0} projet{(portfolioResult.data?.length ?? 0) > 1 ? "s" : ""} dans votre portfolio.</span></Link></li>
      </ul>
      <p className="text-xs text-muted">Le diplôme, l&apos;école, l&apos;adresse et le téléphone ne sont ni demandés ni affichés.</p>
      <ProfileForm
        categories={categories.filter((item) => item.active)}
        skills={skills}
        initial={profile ? {
          name: profile.display_name,
          title: profile.title,
          bio: profile.bio,
          availability: profile.availability,
          languages: profile.languages ?? [],
          categoryIds: categoryLinks.map((item) => item.category_id),
          skillIds: skillLinks.map((item) => item.skill_id),
          skillLevels: Object.fromEntries(skillLinks.map((item) => [item.skill_id, item.level])),
        } : undefined}
      />
    </>
  );
}
