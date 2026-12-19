import Link from "next/link";
import { reviewContent } from "@/lib/actions/moderation";
import { requireAdmin } from "@/lib/auth/session";
import { dbPool } from "@/lib/media/db";
import { formatDate } from "@/lib/format";
import { plainText } from "@/lib/blog/plain";

export const dynamic = "force-dynamic";

const notices: Record<string, string> = {
  approve: "Publication approuvée. L'auteur a été prévenu.",
  unflag: "Marque « sensible » retirée. Le public reste limité aux 18 ans et plus.",
  reject: "Publication refusée et masquée. L'auteur a été prévenu.",
  absent: "Ce contenu n'est plus en attente.",
  erreur: "La décision n'a pas pu être enregistrée.",
};

const ageLabels: Record<string, string> = {
  "12-15": "12 à 15 ans",
  "16-17": "16 à 17 ans",
  "18-22": "18 à 22 ans",
  "23+": "23 ans et plus",
  unknown: "âge non précisé",
};

type Row = {
  id: string;
  type: "post" | "article";
  title: string;
  body: string;
  status: string;
  audience: string[];
  created_at: string;
  username: string;
  display_name: string;
  age_band: string;
  media_url: string | null;
  media_type: string | null;
};

const select = `
  select * from (
    select p.id, 'post' as type, '' as title, p.body, p.status, p.audience, p.created_at, p.sensitive,
           pr.username, pr.display_name, pr.age_band, m.url as media_url, m.media_type
    from public.posts p
    join public.profiles pr on pr.id = p.user_id
    left join lateral (select url, media_type from public.post_media where post_id = p.id limit 1) m on true
    union all
    select a.id, 'article', a.title, a.body, a.status, a.audience, a.created_at, a.sensitive,
           pr.username, pr.display_name, pr.age_band, nullif(a.cover_url, ''), case when a.cover_url <> '' then 'image' end
    from public.community_articles a
    join public.profiles pr on pr.id = a.user_id
  ) content`;

function Decision({ row, decision, label, tone }: { row: Row; decision: string; label: string; tone: "primary" | "line" | "danger" }) {
  const style = tone === "primary" ? "btn btn-primary" : tone === "danger" ? "btn btn-line text-danger" : "btn btn-line";
  return (
    <form action={reviewContent}>
      <input type="hidden" name="id" value={row.id} />
      <input type="hidden" name="type" value={row.type} />
      <input type="hidden" name="decision" value={decision} />
      <button type="submit" className={style}>
        {label}
      </button>
    </form>
  );
}

function Item({ row, children }: { row: Row; children: React.ReactNode }) {
  const href = row.type === "post" ? `/p/${row.id}` : `/articles/${row.id}`;
  return (
    <li className="border border-line bg-white p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="border border-line px-2 py-0.5 font-bold uppercase tracking-wide text-ink">{row.type === "post" ? "Publication" : "Article"}</span>
        <span>
          {row.display_name} · @{row.username} · <strong className="text-ink">{ageLabels[row.age_band] ?? row.age_band}</strong>
        </span>
        <span>· {formatDate(row.created_at)}</span>
        <span>· public : {row.audience.map((band) => ageLabels[band] ?? band).join(", ")}</span>
      </div>
      {row.title ? <p className="mt-3 text-base font-bold text-ink">{row.title}</p> : null}
      <p className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-sm leading-6 text-ink">{(row.type === "article" ? plainText(row.body) : row.body) || "(sans texte)"}</p>
      {row.media_url && row.media_type === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={row.media_url} alt="" className="mt-3 max-h-64 w-auto border border-line" />
      ) : null}
      {row.media_url && row.media_type === "video" ? <video src={row.media_url} controls preload="metadata" className="mt-3 max-h-64 border border-line" /> : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {children}
        <Link href={href} className="text-sm font-semibold text-muted underline">
          Voir sur le site
        </Link>
      </div>
    </li>
  );
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  await requireAdmin();
  const { etat } = await searchParams;
  const db = dbPool();
  const [pending, sensitive] = db
    ? await Promise.all([
        db.query<Row>(`${select} where status = 'pending' order by created_at limit 50`),
        db.query<Row>(`${select} where status = 'published' and sensitive order by created_at desc limit 30`),
      ]).catch(() => [{ rows: [] as Row[] }, { rows: [] as Row[] }])
    : [{ rows: [] as Row[] }, { rows: [] as Row[] }];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-bold">Relecture</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        Un texte qui aborde la sexualité ou un sujet sensible est publié pour les 18 ans et plus, derrière un avertissement. Écrit par un membre de
        12 à 17 ans, il attend ici votre décision. La pornographie et la sollicitation sont refusées automatiquement et n&apos;arrivent jamais ici.
      </p>
      {etat && notices[etat] ? <p className="mt-4 border border-line bg-white p-4 text-sm">{notices[etat]}</p> : null}

      <section className="mt-8">
        <h2 className="text-lg font-bold">En attente ({pending.rows.length})</h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          <strong>Publier</strong> rend le texte visible au public choisi par son auteur, sans avertissement. <strong>Refuser</strong> le masque ; l&apos;auteur est prévenu.
        </p>
        {pending.rows.length === 0 ? <p className="mt-4 text-sm text-muted">Rien à relire.</p> : null}
        <ul className="mt-4 grid gap-4">
          {pending.rows.map((row) => (
            <Item key={row.id} row={row}>
              <Decision row={row} decision="approve" label="Publier" tone="primary" />
              <Decision row={row} decision="reject" label="Refuser" tone="danger" />
            </Item>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Contenus sensibles publiés</h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Réservés aux 18 ans et plus. <strong>Retirer la marque</strong> supprime l&apos;avertissement si le texte est anodin. <strong>Masquer</strong> le retire du site.
        </p>
        {sensitive.rows.length === 0 ? <p className="mt-4 text-sm text-muted">Aucun contenu sensible publié.</p> : null}
        <ul className="mt-4 grid gap-4">
          {sensitive.rows.map((row) => (
            <Item key={row.id} row={row}>
              <Decision row={row} decision="unflag" label="Retirer la marque" tone="line" />
              <Decision row={row} decision="reject" label="Masquer" tone="danger" />
            </Item>
          ))}
        </ul>
      </section>
    </div>
  );
}
