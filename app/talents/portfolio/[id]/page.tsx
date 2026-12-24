import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Pencil } from "lucide-react";
import { ReportButton } from "@/components/network/ReportButton";
import { ShareLink } from "@/components/network/ShareLink";
import { Avatar, PortfolioCard } from "@/components/talents/Cards";
import { WorkGallery } from "@/components/talents/WorkGallery";
import { exerciseNotice } from "@/lib/talents/copy";
import { loadPortfolioItem } from "@/lib/talents/queries";
import { portfolioOrigins } from "@/lib/talents/rules";
import { linkLabel } from "@/lib/talents/showcase";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PortfolioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await loadPortfolioItem(id);
  if (!item) notFound();
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const mine = user?.id === item.userId;
  const origin = portfolioOrigins.find((entry) => entry.value === item.origin)?.label ?? "";
  const path = `/talents/portfolio/${item.id}`;
  return (
    <article className="work">
      <Link href={item.username ? `/talents/profil/${item.username}#realisations` : "/talents/realisations"} className="market-link work-back">
        {item.username ? `Toutes les réalisations de ${item.name}` : "Toutes les réalisations"}
      </Link>
      <div className="work-layout">
        <div className="work-media">
          {item.media.length > 0 ? <WorkGallery images={item.media} title={item.title} /> : (
            <div className="work-noimage">{mine ? "Ajoutez des images pour montrer le résultat." : "Pas d'image pour cette réalisation."}</div>
          )}
        </div>
        <div className="work-info">
          {item.category ? <p className="work-cat">{item.category}</p> : null}
          <h1>{item.title}</h1>
          {item.status !== "published" ? <p className="work-private">Aperçu privé : cette réalisation n&apos;est pas publiée.</p> : null}
          {item.origin === "exercice" ? <p className="work-private">{exerciseNotice}</p> : null}
          {item.username ? (
            <Link href={`/talents/profil/${item.username}`} className="work-author">
              <Avatar url={item.avatarUrl} name={item.name} />
              <span><strong>{item.name}</strong><small>Voir la vitrine</small></span>
            </Link>
          ) : null}
          {item.description ? <p className="work-desc">{item.description}</p> : null}
          <dl className="work-facts">
            {origin ? <div><dt>Cadre</dt><dd>{origin}</dd></div> : null}
            {item.role ? <div><dt>Rôle</dt><dd>{item.role}</dd></div> : null}
            {item.period ? <div><dt>Période</dt><dd>{item.period}</dd></div> : null}
          </dl>
          {item.skills.length > 0 ? <ul className="tp-cats is-static">{item.skills.map((name) => <li key={name}><span>{name}</span></li>)}</ul> : null}
          <div className="work-actions">
            {item.url ? <a href={item.url} className="market-go" rel="noopener noreferrer nofollow" target="_blank">Voir sur {linkLabel(item.url)}<ExternalLink size={14} aria-hidden="true" /></a> : null}
            {mine ? <Link href={`/talents/moi/portfolio/${item.id}`} className="market-ghost"><Pencil size={14} aria-hidden="true" />Modifier</Link> : null}
            <ShareLink path={path} label="Partager" />
          </div>
          <ReportButton targetType="portfolio" targetId={item.id} path={path} />
        </div>
      </div>
      {item.others.length > 0 ? (
        <section className="market-section">
          <h2>Autres réalisations de {item.name}</h2>
          <ul className="work-list">
            {item.others.map((work) => (
              <li key={work.itemId}><PortfolioCard item={{ id: work.itemId, title: work.title, origin: "", mediaIds: work.mediaIds }} /></li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
