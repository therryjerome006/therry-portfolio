import Link from "next/link";
import { Eye, PenLine } from "lucide-react";
import { DeletePost } from "@/components/admin/DeletePost";
import { BlogSearch } from "@/components/blog/BlogSearch";
import { blogCategories } from "@/data/blog";
import { requireAdmin } from "@/lib/auth/session";
import { filterPosts, getAllPosts, readingMinutes } from "@/lib/blog/posts";
import { formatDate } from "@/lib/format";

export default async function AdminBlogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const all = await getAllPosts();
  const posts = filterPosts(all, {
    q: params.q,
    category: params.category,
  }).filter((post) => (params.status ? post.status === params.status : true));
  const published = all.filter((post) => post.status === "published").length;
  const drafts = all.filter((post) => post.status === "draft").length;
  const featured = all.filter((post) => post.featured).length;
  const filtered = Boolean(params.q || params.category || params.status);

  function href(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams();
    const query = {
      q: params.q,
      category: params.category,
      status: params.status,
      ...patch,
    };
    for (const [key, value] of Object.entries(query)) {
      if (value) next.set(key, value);
    }
    const value = next.toString();
    return value ? `/admin/blog?${value}` : "/admin/blog";
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-3xl font-bold text-ink">Articles</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
            Les brouillons restent privés. Seuls les articles publiés apparaissent sur le site.
          </p>
        </div>
        <Link href="/admin/blog/new" className="btn btn-primary">
          <PenLine size={16} aria-hidden="true" />
          Nouvel article
        </Link>
      </div>

      {params.error === "delete" ? (
        <p className="mt-4 rounded-2xl bg-[#fff1f4] px-4 py-3 text-sm text-danger" role="alert">
          La suppression a échoué.
        </p>
      ) : null}

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Tous" value={all.length} tone="var(--ink)" />
        <Stat label="Publiés" value={published} tone="var(--accent)" />
        <Stat label="Brouillons" value={drafts} tone="#b45309" />
        <Stat label="À la une" value={featured} tone="#166534" />
      </ul>

      <div className="mt-6 panel p-4 sm:p-5">
        <BlogSearch initial={params.q ?? ""} basePath="/admin/blog" />
        <div className="mt-4 flex flex-wrap gap-2">
          <FilterLink href={href({ status: undefined })} active={!params.status} label="Tous les statuts" />
          <FilterLink href={href({ status: "published" })} active={params.status === "published"} label="Publiés" />
          <FilterLink href={href({ status: "draft" })} active={params.status === "draft"} label="Brouillons" />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <FilterLink href={href({ category: undefined })} active={!params.category} label="Toutes les catégories" />
          {blogCategories.map((category) => (
            <FilterLink
              key={category}
              href={href({ category })}
              active={params.category === category}
              label={category}
            />
          ))}
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="mt-6 panel px-6 py-12 text-center">
          <p className="text-lg font-bold text-ink">{filtered ? "Aucun article ne correspond." : "Aucun article pour le moment."}</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            {filtered
              ? "Changez la recherche ou les filtres pour revoir la liste."
              : "Le premier article que vous écrivez ici pourra être publié sur le blog."}
          </p>
          {filtered ? null : (
            <Link href="/admin/blog/new" className="btn btn-primary mt-6">
              Écrire un article
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-6 grid gap-4">
          {posts.map((post) => (
            <li key={post.slug} className="panel grid gap-4 p-4 sm:grid-cols-[7.5rem_1fr] sm:p-5">
              <Cover src={post.coverImage} />
              <div className="flex min-w-0 flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={post.status} />
                    <span className="chip">{post.category}</span>
                    {post.featured ? <span className="chip text-accent">À la une</span> : null}
                  </div>
                  <h2 className="mt-3 text-xl font-bold tracking-tight text-ink">{post.title}</h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{post.excerpt}</p>
                  <p className="mt-3 font-mono text-xs text-muted">
                    {post.publishedAt ? formatDate(post.publishedAt) : "Sans date"}
                    {" · "}
                    {readingMinutes(post.content)} min
                    {" · "}
                    /blog/{post.slug}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/blog/${post.slug}/edit`} className="btn btn-line h-10 min-h-0 px-3 text-sm">
                    Modifier
                  </Link>
                  {post.status === "published" ? (
                    <Link href={`/blog/${post.slug}`} className="btn btn-line h-10 min-h-0 px-3 text-sm">
                      <Eye size={15} aria-hidden="true" />
                      Voir
                    </Link>
                  ) : null}
                  <DeletePost slug={post.slug} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <li className="admin-tile">
      <span className="flex items-center gap-2 text-sm font-semibold text-muted">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: tone }} aria-hidden="true" />
        {label}
      </span>
      <span className="admin-figure">{value}</span>
    </li>
  );
}

function StatusBadge({ status }: { status: "draft" | "published" }) {
  const published = status === "published";
  return (
    <span
      className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={
        published
          ? { background: "#e8f6ec", color: "#166534" }
          : { background: "#fff4e5", color: "#9a3412" }
      }
    >
      {published ? "Publié" : "Brouillon"}
    </span>
  );
}

function Cover({ src }: { src: string }) {
  if (!src) {
    return (
      <div className="grid h-28 place-items-center rounded-2xl bg-soft text-xs font-bold text-accent sm:h-full">
        Sans image
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="h-28 w-full rounded-2xl object-cover sm:h-full" />
  );
}

function FilterLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className="section-tab"
      aria-current={active ? "page" : undefined}
    >
      {label}
    </Link>
  );
}
