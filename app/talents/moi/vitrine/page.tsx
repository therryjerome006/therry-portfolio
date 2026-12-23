import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/talents/Cards";
import { ShowcaseForm } from "@/components/talents/forms";
import { adultBands, parseVisibility } from "@/lib/talents/showcase";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ShowcasePage({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user || !supabase) redirect("/connexion?next=/talents/moi/vitrine");
  const [{ data: talent }, { data: showcase }, { data: member }] = await Promise.all([
    supabase.from("talent_profiles").select("status, show_public").eq("user_id", user.id).maybeSingle(),
    supabase.from("talent_showcase").select("location, rate_cents, rate_currency, rate_unit, response_time, experience_years, links, contact_email, contact_url, visibility").eq("user_id", user.id).maybeSingle(),
    supabase.from("profiles").select("username, age_band").eq("id", user.id).maybeSingle(),
  ]);
  const adult = adultBands.includes(String(member?.age_band ?? ""));
  return (
    <>
      <header className="space-head">
        <div>
          <h1>Vitrine et visibilité</h1>
          <p>Choisissez ce que les clients apprennent de vous avant de vous écrire, et qui peut le voir.</p>
        </div>
        {talent && member?.username ? <Link href={`/talents/profil/${member.username}`} className="market-ghost">Voir ma vitrine</Link> : null}
      </header>
      {query.etat === "enregistre" ? <p className="space-note" role="status">Vitrine enregistrée.</p> : null}
      {talent && !(talent.status === "published" && talent.show_public) ? (
        <p className="space-note">Votre profil n&apos;est pas encore publié : personne d&apos;autre que vous ne voit la vitrine. <Link href="/talents/moi" className="market-link">Publier le profil</Link></p>
      ) : null}
      {!talent ? (
        <EmptyState title="Commencez par votre profil" text="La vitrine complète votre profil professionnel. Remplissez-le d'abord, même sans le publier." href="/talents/moi" action="Remplir mon profil" />
      ) : (
        <ShowcaseForm
          adult={adult}
          initial={{
            location: showcase?.location ?? "",
            rate: showcase?.rate_cents ? String(showcase.rate_cents / 100) : "",
            currency: showcase?.rate_currency ?? "HTG",
            unit: showcase?.rate_unit ?? "heure",
            response: showcase?.response_time ?? "",
            experience: showcase?.experience_years == null ? "" : String(showcase.experience_years),
            links: Array.isArray(showcase?.links) ? showcase.links : [],
            contactEmail: showcase?.contact_email ?? "",
            contactUrl: showcase?.contact_url ?? "",
            visibility: parseVisibility(showcase?.visibility),
          }}
        />
      )}
    </>
  );
}
