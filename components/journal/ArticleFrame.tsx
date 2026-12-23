import type { ReactNode } from "react";
import Link from "next/link";
import { ArticleShare } from "@/components/blog/ArticleShare";
import { readingLabel } from "@/lib/format";
import type { JournalItem } from "@/lib/journal/items";

type Neighbor = { href: string; title: string } | null;

export function ArticleFrame({
  category,
  title,
  author,
  authorHref,
  date,
  dateLabel,
  minutes,
  shareUrl,
  cover,
  excerpt,
  children,
  previous,
  next,
  related,
}: {
  category: string;
  title: string;
  author: string;
  authorHref: string;
  date: string;
  dateLabel: string;
  minutes: number;
  shareUrl: string;
  cover?: string;
  excerpt?: string;
  children: ReactNode;
  previous: Neighbor;
  next: Neighbor;
  related: JournalItem[];
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 lg:py-8">
      <nav className="flex flex-wrap gap-1.5 text-sm text-muted" aria-label="Fil d'Ariane">
        <Link href="/articles" className="hover:text-ink">Articles</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/articles?rubrique=${encodeURIComponent(category)}`} className="hover:text-ink">{category}</Link>
      </nav>

      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0">
          <Link href={`/articles?rubrique=${encodeURIComponent(category)}`} className="chip text-accent">
            {category}
          </Link>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.08] sm:text-5xl">{title}</h1>
          {excerpt ? <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">{excerpt}</p> : null}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="flex flex-wrap gap-x-3 text-sm text-muted">
              <Link href={authorHref} className="font-semibold text-ink">
                {author}
              </Link>
              <time dateTime={date}>{dateLabel}</time>
              <span>{readingLabel(minutes)}</span>
            </p>
            <ArticleShare title={title} url={shareUrl} />
          </div>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="mt-6 aspect-[16/9] w-full rounded-[var(--radius-card)] object-cover" />
          ) : null}
          <div className="mt-8 max-w-3xl">{children}</div>
          <div className="panel mt-10 flex max-w-3xl flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="text-sm text-muted">Écrit par</p>
              <p className="mt-0.5 font-serif text-2xl">
                <Link href={authorHref}>{author}</Link>
              </p>
            </div>
            <Link href={authorHref} className="btn btn-line">
              Voir son profil
            </Link>
          </div>
          <div className="mt-6 max-w-3xl">
            <p className="mb-2 text-sm font-semibold text-muted">Partager cet article</p>
            <ArticleShare title={title} url={shareUrl} />
          </div>
          <nav className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-2" aria-label="Articles voisins">
            {previous ? (
              <Link href={previous.href} className="panel p-4">
                <span className="text-sm text-muted">Article précédent</span>
                <span className="mt-1 block font-semibold">{previous.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={next.href} className="panel p-4 sm:text-right">
                <span className="text-sm text-muted">Article suivant</span>
                <span className="mt-1 block font-semibold">{next.title}</span>
              </Link>
            ) : null}
          </nav>
        </article>

        <aside className="lg:sticky lg:top-8">
          <h2 className="text-xl font-bold">À lire aussi</h2>
          {related.length === 0 ? (
            <p className="mt-3 text-sm leading-6 text-muted">D&apos;autres articles de la communauté apparaîtront ici.</p>
          ) : (
            <ul className="mt-3 grid gap-3">
              {related.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="panel grid grid-cols-[76px_1fr] gap-3 p-2">
                    {item.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.cover} alt="" className="h-[76px] w-full rounded-2xl object-cover" />
                    ) : (
                      <span className="flex h-[76px] items-end rounded-2xl bg-soft p-2 font-serif text-2xl text-accent" aria-hidden="true">
                        {item.category.slice(0, 1)}
                      </span>
                    )}
                    <span className="min-w-0 py-1 pr-1">
                      <span className="text-sm font-semibold text-accent">{item.category}</span>
                      <span className="mt-0.5 line-clamp-2 block text-sm font-bold leading-5">{item.title}</span>
                      <span className="mt-1 block text-xs text-muted">{item.dateLabel}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/articles" className="mt-4 inline-block text-sm font-semibold text-accent">
            Tous les articles
          </Link>
        </aside>
      </div>
    </div>
  );
}
