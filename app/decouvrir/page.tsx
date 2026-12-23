import type { Metadata } from "next";
import Link from "next/link";
import { Search, Sparkles } from "lucide-react";
import { Avatar } from "@/components/network/Avatar";
import { CommunityCard } from "@/components/network/CommunityCard";
import { MediaGrid } from "@/components/network/MediaGrid";
import { PostCard } from "@/components/network/PostCard";
import { loadEditorialDirectory } from "@/lib/editorial/public";
import { categoryLabel } from "@/lib/editorial/constants";
import { loadCommunities, loadFeed } from "@/lib/network/feed";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Découvrir", description: "Personnes, communautés et publications à découvrir sur TY Space." };

export default async function DiscoverPage() {
  const supabase = await createClient();
  const [communities, trending, editorial, people] = await Promise.all([
    loadCommunities(),
    loadFeed("tendances", 0),
    loadEditorialDirectory(),
    supabase
      ? supabase.from("profiles").select("username, display_name, avatar_url, bio").order("created_at", { ascending: false }).limit(12)
      : Promise.resolve({ data: [] }),
  ]);
  const withMedia = trending.posts.filter((post) => post.media && !post.sensitive);
  const twits = trending.posts.filter((post) => !post.media).slice(0, 3);

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-8 px-4 py-4 lg:py-8">
      <section className="grid gap-4">
        <h1 className="text-3xl font-bold">Découvrir</h1>
        <form action="/recherche" className="search-pill" role="search">
          <Search size={20} aria-hidden="true" />
          <input name="q" maxLength={60} placeholder="Chercher une personne ou un mot" aria-label="Rechercher" />
        </form>
      </section>

      {withMedia.length ? (
        <section className="grid gap-3" aria-labelledby="tendances">
          <h2 id="tendances" className="text-lg font-bold">Les plus aimées</h2>
          <MediaGrid posts={withMedia} wide />
        </section>
      ) : null}

      {editorial.length ? (
        <section className="grid gap-3" aria-labelledby="profils">
          <h2 id="profils" className="text-lg font-bold">Profils à suivre</h2>
          <ul className="scroll-row">
            {editorial.map((profile) => (
              <li key={profile.id}>
                <Link href={`/redaction/${profile.slug}`} className="follow-card">
                  <Avatar name={profile.name} url={profile.avatarUrl} size={64} ring />
                  <span className="mt-2 line-clamp-1 font-bold">{profile.name}</span>
                  <span className="text-sm text-accent">{categoryLabel(profile.category)}</span>
                  <span className="mt-1 line-clamp-2 text-sm leading-5 text-muted">{profile.description}</span>
                  <span className="mt-auto pt-2 text-xs text-muted">
                    {profile.followers} {profile.followers > 1 ? "abonnés" : "abonné"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {(people.data ?? []).length ? (
        <section className="grid gap-3" aria-labelledby="membres">
          <h2 id="membres" className="text-lg font-bold">Nouveaux membres</h2>
          <ul className="scroll-row is-people">
            {(people.data ?? []).map((person) => (
              <li key={person.username}>
                <Link href={`/profil/${person.username}`} className="grid justify-items-center gap-1.5 text-center">
                  <Avatar name={String(person.display_name)} url={person.avatar_url} size={64} />
                  <span className="line-clamp-1 w-full text-sm font-semibold">{person.display_name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-3" aria-labelledby="communautes">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="communautes" className="text-lg font-bold">Communautés</h2>
          <Link href="/communautes" className="text-sm font-semibold text-accent">
            Tout voir
          </Link>
        </div>
        <ul className="community-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {communities.slice(0, 6).map((community) => (
            <li key={community.id}>
              <CommunityCard community={community} />
            </li>
          ))}
        </ul>
      </section>

      {twits.length ? (
        <section className="grid gap-3" aria-labelledby="twits">
          <h2 id="twits" className="text-lg font-bold">Twits populaires</h2>
          <div className="grid max-w-[34rem] grid-cols-1 gap-4">
            {twits.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      <Link href="/talents" className="panel flex items-center gap-4 p-5">
        <span className="create-icon h-12 w-12">
          <Sparkles size={22} />
        </span>
        <span>
          <span className="block font-bold">TY Space Talents</span>
          <span className="block text-sm text-muted">Portfolios, services et missions des membres.</span>
        </span>
      </Link>
    </div>
  );
}
