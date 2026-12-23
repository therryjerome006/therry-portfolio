import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, Pencil, Plus } from "lucide-react";
import { EmptyState, mediaUrl } from "@/components/talents/Cards";
import { MiniAction } from "@/components/talents/MiniAction";
import { movePortfolio } from "@/lib/actions/talents";
import { audienceLabels, parseVisibility } from "@/lib/talents/showcase";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const statusNames: Record<string, string> = { draft: "Brouillon", published: "Publiée", archived: "Archivée" };

export default async function MyWorksPage() {
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user || !supabase) redirect("/connexion?next=/talents/moi/realisations");
  const [{ data: items }, { data: showcase }, { data: profile }] = await Promise.all([
    supabase
      .from("portfolio_items")
      .select("id, title, status, origin, updated_at, portfolio_media(id, sort_order, created_at)")
      .eq("user_id", user.id)
      .order("sort_order")
      .order("updated_at", { ascending: false }),
    supabase.from("talent_showcase").select("visibility").eq("user_id", user.id).maybeSingle(),
    supabase.from("talent_profiles").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  const audience = parseVisibility(showcase?.visibility).portfolio;
  const list = (items ?? []).map((item) => ({
    ...item,
    media: (Array.isArray(item.portfolio_media) ? item.portfolio_media : [])
      .slice()
      .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) || String(a.created_at).localeCompare(String(b.created_at))),
  }));
  return (
    <>
      <header className="space-head">
        <div>
          <h1>Mes réalisations</h1>
          <p>Le premier projet de la liste et sa première image servent de couverture à votre carte dans l&apos;annuaire. Visibles par : <strong>{audienceLabels[audience]}</strong> · <Link href="/talents/moi/vitrine#visibilite" className="market-link">changer</Link></p>
        </div>
        {profile ? <Link href="/talents/moi/portfolio/nouveau" className="market-go"><Plus size={16} aria-hidden="true" />Ajouter une réalisation</Link> : null}
      </header>
      {!profile ? (
        <EmptyState title="Commencez par votre profil" text="Une réalisation est rattachée à votre profil professionnel. Remplissez-le d'abord, même sans le publier." href="/talents/moi" action="Remplir mon profil" />
      ) : list.length === 0 ? (
        <EmptyState title="Aucune réalisation" text="Ajoutez un projet terminé avec quelques images : un logo, un site, une vidéo, une affiche. Un brouillon reste visible seulement pour vous." href="/talents/moi/portfolio/nouveau" action="Ajouter ma première réalisation" />
      ) : (
        <ol className="manage-list">
          {list.map((item, index) => (
            <li key={item.id} className="manage-row">
              <span className="manage-thumb">
                {item.media[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(String(item.media[0].id))} alt="" />
                ) : <span>Sans image</span>}
              </span>
              <span className="manage-text">
                <strong>{item.title}</strong>
                <small>
                  <span className={`manage-status is-${item.status}`}>{statusNames[item.status] ?? item.status}</span>
                  {item.media.length} image{item.media.length > 1 ? "s" : ""}
                </small>
              </span>
              <span className="manage-tools">
                <MiniAction action={movePortfolio} fields={{ id: item.id, direction: "up" }} label={`Monter « ${item.title} »`} disabled={index === 0}>
                  <ArrowUp size={16} aria-hidden="true" />
                </MiniAction>
                <MiniAction action={movePortfolio} fields={{ id: item.id, direction: "down" }} label={`Descendre « ${item.title} »`} disabled={index === list.length - 1}>
                  <ArrowDown size={16} aria-hidden="true" />
                </MiniAction>
                <Link href={`/talents/portfolio/${item.id}`} className="mini-action" aria-label={`Voir « ${item.title} »`} title="Voir"><Eye size={16} aria-hidden="true" /></Link>
                <Link href={`/talents/moi/portfolio/${item.id}`} className="mini-action is-label"><Pencil size={15} aria-hidden="true" />Modifier</Link>
              </span>
              <span className="sr-only">Position {index + 1} sur {list.length}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
