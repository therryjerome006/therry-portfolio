import Link from "next/link";
import { readingLabel } from "@/lib/format";
import { articleCategories } from "@/lib/network/constants";
import type { JournalItem } from "@/lib/journal/items";

function Cover({ item, className }: { item: JournalItem; className: string }) {
  if (!item.cover) {
    return (
      <div className={`${className} flex items-end bg-soft p-4`} aria-hidden="true">
        <span className="font-serif text-4xl text-accent">{item.category.slice(0, 1)}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.cover} alt="" className={`${className} object-cover`} />
  );
}

function StoryMeta({ item }: { item: JournalItem }) {
  return (
    <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-muted">
      <Link href={item.authorHref} className="font-semibold text-ink">
        {item.author}
      </Link>
      <time dateTime={item.date}>{item.dateLabel}</time>
      <span>{readingLabel(item.minutes)}</span>
    </p>
  );
}

export function Magazine({ items, rubrique }: { items: JournalItem[]; rubrique?: string }) {
  const active = rubrique && items.some((item) => item.category === rubrique) ? rubrique : "";
  const visible = active ? items.filter((item) => item.category === active) : items;
  const lead = visible[0];
  const side = visible.slice(1, 4);
  const rest = visible.slice(4);
  const known = new Set<string>(articleCategories);
  const rubrics = [...new Set(items.map((item) => item.category))].sort((a, b) => {
    const ai = known.has(a) ? articleCategories.indexOf(a as (typeof articleCategories)[number]) : 99;
    const bi = known.has(b) ? articleCategories.indexOf(b as (typeof articleCategories)[number]) : 99;
    return ai - bi || a.localeCompare(b, "fr");
  });
  const sections = active
    ? []
    : rubrics
        .map((category) => ({
          category,
          items: items.filter((item) => item.category === category && item.href !== lead?.href).slice(0, 4),
        }))
        .filter((section) => section.items.length > 0);

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-4 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Articles</h1>
        <Link href="/articles/ecrire" className="btn btn-primary">
          Écrire un article
        </Link>
      </div>

      <nav className="section-tabs -mt-2" aria-label="Rubriques">
        <Link href="/articles" className="section-tab" aria-current={active ? undefined : "page"}>
          Toutes
        </Link>
        {rubrics.map((category) => (
          <Link key={category} href={`/articles?rubrique=${encodeURIComponent(category)}`} className="section-tab" aria-current={active === category ? "page" : undefined}>
            {category}
          </Link>
        ))}
      </nav>

      {!lead ? (
        <div className="panel grid justify-items-start gap-3 p-6">
          <p className="text-lg font-bold">Aucun article pour le moment</p>
          <p className="text-sm leading-6 text-muted">Le premier texte de la communauté s&apos;affichera ici, à côté des articles du développeur.</p>
          <Link href="/articles/ecrire" className="btn btn-primary">
            Écrire le premier
          </Link>
        </div>
      ) : (
        <>
          <section aria-label="À la une" className={`grid gap-4 ${side.length > 0 ? "lg:grid-cols-[1.5fr_0.9fr]" : ""}`}>
            <article className="panel overflow-hidden">
              <Link href={lead.href} className="block overflow-hidden">
                <Cover item={lead} className="aspect-[16/9] w-full" />
              </Link>
              <div className="p-5 sm:p-6">
                <Link href={`/articles?rubrique=${encodeURIComponent(lead.category)}`} className="chip text-accent">
                  {lead.category}
                </Link>
                <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
                  <Link href={lead.href}>{lead.title}</Link>
                </h2>
                {lead.excerpt ? <p className="mt-3 max-w-3xl text-base leading-7 text-muted">{lead.excerpt}</p> : null}
                <StoryMeta item={lead} />
              </div>
            </article>
            {side.length > 0 ? (
              <ul className="grid content-start gap-3">
                {side.map((item) => (
                  <li key={item.href}>
                    <article className="panel grid grid-cols-[104px_1fr] gap-3 p-2.5">
                      <Link href={item.href} className="block overflow-hidden rounded-2xl">
                        <Cover item={item} className="h-24 w-full" />
                      </Link>
                      <div className="min-w-0 py-1 pr-2">
                        <Link href={`/articles?rubrique=${encodeURIComponent(item.category)}`} className="text-sm font-semibold text-accent">
                          {item.category}
                        </Link>
                        <h3 className="mt-0.5 line-clamp-3 font-bold leading-5">
                          <Link href={item.href}>{item.title}</Link>
                        </h3>
                        <p className="mt-1 text-sm text-muted">{item.dateLabel}</p>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {active && rest.length > 0 ? (
            <section className="grid gap-4">
              <h2 className="text-xl font-bold">Autres articles en {active}</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((item) => (
                  <StoryCard key={item.href} item={item} />
                ))}
              </ul>
            </section>
          ) : null}

          {sections.map((section) => (
            <section key={section.category} className="grid gap-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-xl font-bold">{section.category}</h2>
                <Link href={`/articles?rubrique=${encodeURIComponent(section.category)}`} className="text-sm font-semibold text-accent">
                  Tout voir
                </Link>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {section.items.map((item) => (
                  <StoryCard key={item.href} item={item} />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

function StoryCard({ item }: { item: JournalItem }) {
  return (
    <li>
      <article className="story-card panel flex h-full flex-col overflow-hidden">
        <Link href={item.href} className="block overflow-hidden">
          <Cover item={item} className="aspect-[16/10] w-full" />
        </Link>
        <div className="flex flex-1 flex-col p-4">
          <span className="text-sm font-semibold text-accent">{item.category}</span>
          <h3 className="mt-1 font-serif text-xl leading-snug">
            <Link href={item.href}>{item.title}</Link>
          </h3>
          <StoryMeta item={item} />
        </div>
      </article>
    </li>
  );
}
