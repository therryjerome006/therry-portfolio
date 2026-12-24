import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Star, Trash2 } from "lucide-react";
import { deletePortfolio, deletePortfolioImage, savePortfolioImageText, setPortfolioCover } from "@/lib/actions/talents";
import { ActionForm } from "@/components/talents/ActionForm";
import { mediaUrl } from "@/components/talents/Cards";
import { MiniAction } from "@/components/talents/MiniAction";
import { PortfolioForm } from "@/components/talents/forms";
import { loadCategories, loadSkills } from "@/lib/talents/queries";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EditPortfolioPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ etat?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user || !supabase) redirect(`/connexion?next=/talents/moi/portfolio/${id}`);
  const { data } = await supabase.from("portfolio_items").select("id, user_id, title, description, origin, role_label, period_label, external_url, category_id, status").eq("id", id).maybeSingle();
  if (!data || data.user_id !== user.id) notFound();
  const [categories, skills, media, links] = await Promise.all([
    loadCategories(),
    loadSkills(),
    supabase.from("portfolio_media").select("id, sort_order, created_at, alt_text").eq("item_id", id).order("sort_order").order("created_at"),
    supabase.from("portfolio_skills").select("skill_id").eq("item_id", id),
  ]);
  const images = media.data ?? [];
  return (
    <>
      <header className="space-head">
        <div>
          <h1>Modifier la réalisation</h1>
          <p>{data.status === "published" ? "Publiée : les changements sont visibles dès l'enregistrement." : "Pas encore publiée : vous seul la voyez."}</p>
        </div>
        <Link href={`/talents/portfolio/${id}`} className="market-ghost">Voir la page</Link>
      </header>
      {query.etat === "enregistre" ? <p className="space-note" role="status">Réalisation enregistrée.</p> : null}

      <section className="form-block" aria-labelledby="images-title">
        <h2 id="images-title" className="form-title">Images <span>{images.length} / 8</span></h2>
        {images.length === 0 ? <p className="form-help">Aucune image pour l&apos;instant. Ajoutez-en avec le formulaire ci-dessous.</p> : (
          <ul className="image-manager">
            {images.map((image, index) => (
              <li key={image.id}>
                <span className="image-manager-pic">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(image.id)} alt="" />
                  {index === 0 ? <span className="image-manager-badge">Couverture</span> : null}
                </span>
                <ActionForm action={savePortfolioImageText} submit="Enregistrer" path={`/talents/moi/portfolio/${id}`}>
                  <input type="hidden" name="item" value={id} />
                  <input type="hidden" name="media" value={image.id} />
                  <label className="grid gap-1 text-xs font-semibold">Description de l&apos;image (pour les lecteurs d&apos;écran)
                    <input name="alt" maxLength={120} defaultValue={image.alt_text ?? ""} className="field" placeholder="Ex. : logo sur une enseigne" />
                  </label>
                </ActionForm>
                <span className="image-manager-tools">
                  {index > 0 ? (
                    <MiniAction action={setPortfolioCover} fields={{ item: id, media: image.id }} label="Mettre en couverture" className="mini-action is-label">
                      <Star size={15} aria-hidden="true" />Couverture
                    </MiniAction>
                  ) : null}
                  <MiniAction action={deletePortfolioImage} fields={{ item: id, media: image.id }} label="Retirer cette image" confirm="Retirer cette image de la réalisation ?" className="mini-action is-label is-danger">
                    <Trash2 size={15} aria-hidden="true" />Retirer
                  </MiniAction>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PortfolioForm
        id={id}
        categories={categories.filter((item) => item.active)}
        skills={skills}
        initial={{
          title: data.title,
          description: data.description,
          origin: data.origin,
          role: data.role_label,
          period: data.period_label,
          url: data.external_url,
          category: data.category_id ?? "",
          status: data.status,
          skillIds: (links.data ?? []).map((row) => String(row.skill_id)),
          images: images.length,
        }}
      />
      <details className="danger-zone">
        <summary>Supprimer cette réalisation</summary>
        <ActionForm action={deletePortfolio} submit="Supprimer définitivement" path={`/talents/moi/portfolio/${id}`}>
          <input type="hidden" name="id" value={id} />
          <label className="grid gap-1 text-sm font-semibold">Écrivez supprimer pour confirmer<input name="confirm" className="field" /></label>
        </ActionForm>
      </details>
    </>
  );
}
