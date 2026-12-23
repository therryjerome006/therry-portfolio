import Link from "next/link";
import { EmptyState, PortfolioCard } from "@/components/talents/Cards";
import { categoryTree, loadCategories, loadGallery, talentPageSize } from "@/lib/talents/queries";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ categorie?: string; page?: string }> }) {
  const query = await searchParams;
  const page = Math.max(0, Number(query.page ?? 0) || 0);
  const category = query.categorie ?? "";
  const supabase = await createClient();
  const [items, categories, user] = await Promise.all([
    loadGallery(page, category),
    loadCategories(),
    supabase ? supabase.auth.getUser().then((result) => result.data.user) : Promise.resolve(null),
  ]);
  const groups = categoryTree(categories);
  const link = (slug: string, at = 0) => {
    const params = new URLSearchParams();
    if (slug) params.set("categorie", slug);
    if (at > 0) params.set("page", String(at));
    const text = params.toString();
    return text ? `/talents/realisations?${text}` : "/talents/realisations";
  };
  return (
    <>
      <header className="gallery-head">
        <h1>Réalisations</h1>
        <p>Des projets terminés par les membres, avec leurs images. Ouvrez-en un pour voir le travail en grand et contacter son auteur.</p>
        <Link href={user ? "/talents/moi/portfolio/nouveau" : "/connexion?next=/talents/moi/portfolio/nouveau"} className="market-go">Ajouter une réalisation</Link>
      </header>
      <nav className="gallery-filter" aria-label="Filtrer par catégorie">
        <Link href={link("")} aria-current={category === "" ? "page" : undefined}>Toutes</Link>
        {groups.map((group) => (
          <Link key={group.parent.id} href={link(group.parent.slug)} aria-current={category === group.parent.slug ? "page" : undefined}>{group.parent.name}</Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState
          title={page > 0 ? "Plus de réalisation" : "Aucune réalisation ici pour l'instant"}
          text={page > 0 ? "Vous avez tout vu pour ce filtre." : "Une réalisation apparaît ici quand elle est publiée avec au moins une image."}
          href={page > 0 ? link(category) : undefined}
          action={page > 0 ? "Revenir au début" : undefined}
        />
      ) : (
        <ul className="work-list is-wide">
          {items.map((item) => (
            <li key={item.id}>
              <PortfolioCard item={{ ...item, author: { name: item.name, avatarUrl: item.avatarUrl } }} />
            </li>
          ))}
        </ul>
      )}
      {items.length >= talentPageSize ? <Link className="market-ghost gallery-more" href={link(category, page + 1)}>Voir plus de réalisations</Link> : null}
    </>
  );
}
