import Link from "next/link";
import { Avatar } from "@/components/talents/Cards";
import type { ClientSummary } from "@/lib/talents/queries";

function memberSince(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return "";
  return new Date(time).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

/** What a freelancer may know about a client before answering: who they are and their track record, in totals. */
export function ClientCard({ summary, name, username, avatarUrl, kind, signedIn }: { summary: ClientSummary | null; name: string; username: string; avatarUrl: string; kind: string; signedIn: boolean }) {
  return (
    <section className="client-card" aria-label="À propos du client">
      <p className="tp-label" aria-hidden="true">À propos du client</p>
      <Link href={username ? `/profil/${username}` : "#"} className="client-who">
        <Avatar url={avatarUrl} name={name || "Client"} />
        <span><strong>{name || "Client"}</strong><small>{kind}</small></span>
      </Link>
      {summary ? (
        <dl className="client-stats">
          {memberSince(summary.memberSince) ? <div><dt>Membre depuis</dt><dd>{memberSince(summary.memberSince)}</dd></div> : null}
          <div><dt>Missions publiées</dt><dd>{summary.published}{summary.open > 0 ? <small> · {summary.open} ouverte{summary.open > 1 ? "s" : ""}</small> : null}</dd></div>
          <div><dt>Projets terminés</dt><dd>{summary.done}{summary.projects > 0 ? <small> sur {summary.projects}</small> : null}</dd></div>
          {summary.cancelled > 0 ? <div><dt>Projets annulés</dt><dd>{summary.cancelled}</dd></div> : null}
          <div><dt>Avis reçus</dt><dd>{summary.reviews > 0 && summary.rating != null ? <>{summary.rating.toFixed(1)} / 5 <small>· {summary.reviews} avis</small></> : "Aucun pour l'instant"}</dd></div>
        </dl>
      ) : signedIn ? null : (
        <p className="market-muted">Connectez-vous pour voir l&apos;historique du client : missions publiées, projets terminés et avis.</p>
      )}
      <p className="market-muted client-note">Totaux calculés par TY Space à partir des missions passées sur le site. Aucun badge de vérification n&apos;est attribué.</p>
    </section>
  );
}
