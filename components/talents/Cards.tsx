import Link from "next/link";
import { Clock, Images, MapPin, RotateCcw, Users } from "lucide-react";
import { missionTypes } from "@/lib/talents/rules";
import { availabilityLabels } from "@/lib/talents/copy";
import { groupedAmount, rateLine } from "@/lib/talents/showcase";
import type { TalentOpportunity, TalentPerson, TalentService } from "@/lib/talents/queries";

export function EmptyState({ title, text, href, action }: { title: string; text: string; href?: string; action?: string }) {
  return (
    <div className="market-empty">
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
        {href && action ? <Link href={href} className="market-go mt-3 inline-flex items-center">{action}</Link> : null}
      </div>
    </div>
  );
}

function hue(value: string) {
  return [...value].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

function startingPrice(cents: number | null, mode: string, currency: string) {
  if (mode !== "indicatif" || cents == null) return { prefix: "Prix", amount: "Sur devis" };
  const grouped = String(Math.trunc(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return { prefix: "À partir de", amount: `${grouped} ${currency}` };
}

export function mediaUrl(id: string) {
  return `/api/talents/fichier?id=${id}&type=portfolio`;
}

export function Avatar({ url, name, size = "md" }: { url: string; name: string; size?: "sm" | "md" | "lg" | "xl" }) {
  return (
    <span className={`t-avatar is-${size}`} style={url ? undefined : { background: `hsl(${hue(name)} 38% 30%)` }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" />
      ) : initials(name)}
    </span>
  );
}

export function AvailabilityDot({ value }: { value: string }) {
  if (!availabilityLabels[value]) return null;
  return <span className={`t-dot is-${value}`}><span aria-hidden="true" />{availabilityLabels[value]}</span>;
}

/** A person in the directory: their best work on top, then who they are and what they charge. */
export function TalentCard({ person }: { person: TalentPerson }) {
  const rate = rateLine(person.details.rateCents, person.details.rateCurrency, person.details.rateUnit, true);
  return (
    <Link href={`/talents/profil/${person.username}`} className="tcard">
      <span className="tcard-cover">
        {person.coverId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(person.coverId)} alt="" loading="lazy" />
        ) : (
          <span className="tcard-pattern" style={{ ["--h" as string]: hue(person.username || person.name) }} aria-hidden="true">
            {person.title || person.name}
          </span>
        )}
      </span>
      <span className="tcard-body">
        <Avatar url={person.avatarUrl} name={person.name} />
        <span className="tcard-name">{person.name}</span>
        <span className="tcard-title">{person.title || `@${person.username}`}</span>
        <span className="tcard-meta">
          {person.details.location ? <span><MapPin size={14} aria-hidden="true" />{person.details.location}</span> : null}
          {person.works > 0 ? <span><Images size={14} aria-hidden="true" />{person.works} réalisation{person.works > 1 ? "s" : ""}</span> : null}
        </span>
        {person.categories.length > 0 ? (
          <span className="tcard-tags">
            {person.categories.slice(0, 2).map((item) => <span key={item.slug}>{item.name}</span>)}
          </span>
        ) : null}
        <span className="tcard-foot">
          <AvailabilityDot value={person.availability} />
          {rate ? <span className="tcard-rate"><small>dès</small> {rate}</span> : null}
        </span>
      </span>
    </Link>
  );
}

export function ServiceCard({ service }: { service: TalentService }) {
  const price = startingPrice(service.priceCents, service.priceMode, service.currency);
  return (
    <article className="gig scard">
      <Link href={`/talents/services/${service.id}`} className="gig-cover">
        {service.coverId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/talents/fichier?id=${service.coverId}&type=service`} alt="" loading="lazy" />
        ) : (
          <span className="gig-fallback" style={{ background: `hsl(${hue(service.category || service.title)} 46% 36%)` }}>{service.category || service.title}</span>
        )}
        {service.category ? <span className="scard-tag">{service.category}</span> : null}
      </Link>
      <Link href={`/talents/profil/${service.username}`} className="gig-seller">
        <Avatar url={service.avatarUrl} name={service.name || "Membre"} size="sm" />
        {service.name || "Membre"}
      </Link>
      <Link href={`/talents/services/${service.id}`} className="gig-title">{service.title}</Link>
      <div className="scard-foot">
        <span className="scard-facts">
          <span><Clock size={14} aria-hidden="true" />{service.delayDays} j</span>
          {service.revisions > 0 ? <span><RotateCcw size={14} aria-hidden="true" />{service.revisions}</span> : null}
        </span>
        <p className="gig-price"><small>{price.prefix}</small><strong>{price.amount}</strong></p>
      </div>
    </article>
  );
}

function since(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return "";
  const days = Math.floor((Date.now() - time) / 86_400_000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days < 30) return `il y a ${days} jours`;
  return new Date(time).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}

/** A client's project: words first, since a project has no picture. */
export function OpportunityCard({ item }: { item: TalentOpportunity }) {
  const budget = item.budgetMode === "discuter" || item.budgetCents == null ? "À discuter" : `${groupedAmount(item.budgetCents)} ${item.currency}`;
  const type = missionTypes.find((entry) => entry.value === item.missionType)?.label ?? "";
  const posted = since(item.publishedAt);
  return (
    <Link href={`/talents/opportunites/${item.id}`} className="ocard">
      <span className="ocard-top">
        {item.category ? <span className="ocard-cat">{item.category}</span> : null}
        {type ? <span>{type}</span> : null}
      </span>
      <span className="ocard-title">{item.title}</span>
      <span className="ocard-desc">{item.description}</span>
      <span className="ocard-facts">
        <span><small>Budget</small>{budget}</span>
        <span><small>Délai</small>{item.durationDays} j</span>
        <span><small>Places</small><Users size={13} aria-hidden="true" /> {item.seats}</span>
      </span>
      <span className="ocard-foot">{item.name || "Client"}{posted ? ` · publié ${posted}` : ""}</span>
    </Link>
  );
}

export type WorkCardItem = {
  id: string;
  title: string;
  description?: string;
  origin: string;
  status?: string;
  mediaIds?: string[];
  author?: { name: string; avatarUrl: string };
  category?: string;
};

const statusNames: Record<string, string> = { draft: "Brouillon", archived: "Archivée" };

/** A finished work: the picture leads, the words stay short. */
export function PortfolioCard({ item }: { item: WorkCardItem }) {
  const cover = item.mediaIds?.[0];
  const count = item.mediaIds?.length ?? 0;
  return (
    <Link href={`/talents/portfolio/${item.id}`} className="wcard">
      <span className="wcard-cover">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(cover)} alt="" loading="lazy" />
        ) : (
          <span className="tcard-pattern" style={{ ["--h" as string]: hue(item.title) }} aria-hidden="true">{item.title}</span>
        )}
        {count > 1 ? <span className="wcard-count"><Images size={13} aria-hidden="true" />{count}</span> : null}
        {item.status && statusNames[item.status] ? <span className="wcard-status">{statusNames[item.status]}</span> : null}
      </span>
      <span className="wcard-title">{item.title}</span>
      {item.author ? (
        <span className="wcard-author"><Avatar url={item.author.avatarUrl} name={item.author.name} size="sm" />{item.author.name}</span>
      ) : item.category ? <span className="wcard-sub">{item.category}</span> : null}
      {item.origin === "exercice" ? <span className="wcard-sub">Exercice fictif, pas une commande réelle.</span> : null}
    </Link>
  );
}
