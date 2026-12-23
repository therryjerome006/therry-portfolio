import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Avatar } from "@/components/network/Avatar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Recherche", robots: { index: false, follow: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const query = (await searchParams).q?.trim().slice(0, 60) ?? "";
  const supabase = query && (await createClient());
  const safe = query.replace(/[%_,]/g, "");
  const [people, posts] = supabase
    ? await Promise.all([
        supabase.from("profiles").select("username, display_name, avatar_url").ilike("username", `%${safe}%`).limit(8),
        supabase.from("posts").select("id, body, profiles!posts_user_id_fkey(username)").ilike("body", `%${safe}%`).limit(8),
      ])
    : [{ data: [] }, { data: [] }];

  const found = (people.data ?? []).length + (posts.data ?? []).length;

  return (
    <div className="mx-auto grid w-full max-w-xl gap-6 px-4 py-4 lg:py-8">
      <h1 className="text-3xl font-bold">Recherche</h1>
      <form className="search-pill" action="/recherche" role="search">
        <Search size={20} aria-hidden="true" />
        <input name="q" defaultValue={query} maxLength={60} placeholder="Un nom ou un mot" aria-label="Recherche" autoFocus={!query} />
      </form>
      {query && found === 0 ? <p className="text-muted">Aucun résultat pour « {query} ». Essayez un autre nom ou un mot plus court.</p> : null}
      {(people.data ?? []).length > 0 ? (
        <section className="grid gap-2">
          <h2 className="text-lg font-bold">Personnes</h2>
          <ul className="grid gap-1">
            {(people.data ?? []).map((person) => (
              <li key={person.username}>
                <Link href={`/profil/${person.username}`} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-soft">
                  <Avatar name={person.display_name || person.username} url={person.avatar_url} size={44} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{person.display_name}</span>
                    <span className="block truncate text-sm text-muted">@{person.username}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {(posts.data ?? []).length > 0 ? (
        <section className="grid gap-2">
          <h2 className="text-lg font-bold">Publications</h2>
          <ul className="grid gap-2">
            {(posts.data ?? []).map((post) => (
              <li key={post.id}>
                <Link href={`/p/${post.id}`} className="panel block p-4">
                  <span className="line-clamp-3 leading-6">{post.body || "Publication"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
