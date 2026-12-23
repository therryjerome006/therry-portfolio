import type { Metadata } from "next";
import Link from "next/link";
import { CommunityRing } from "@/components/network/CommunityRing";
import { FeedList } from "@/components/network/FeedList";
import { SectionTabs } from "@/components/network/SectionTabs";
import { feedTabs, isFeedTab } from "@/lib/network/constants";
import { loadCommunities, loadFeed } from "@/lib/network/feed";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Accueil",
  description: "Le fil de TY Space : twits, photos et vidéos courtes de la communauté.",
};

export default async function HomePage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const params = await searchParams;
  const requested = params.onglet ?? "pour-toi";
  const tab = isFeedTab(requested) ? requested : "pour-toi";
  const [feed, communities] = await Promise.all([loadFeed(tab, 0), loadCommunities()]);

  return (
    <div className="feed-page mx-auto grid w-full max-w-[34rem] grid-cols-1 gap-3 px-3 pb-6 sm:px-4 lg:pt-4">
      <CommunityRing communities={communities} />
      <SectionTabs
        label="Fil"
        active={tab}
        items={feedTabs.map((item) => [item.id, item.label] as const)}
        hrefFor={(id) => (id === "pour-toi" ? "/" : `/?onglet=${id}`)}
      />

      {!feed.ready ? (
        <p className="panel p-4 text-sm leading-6 text-muted">Le fil sera disponible dès que la base du réseau est en place.</p>
      ) : null}

      {feed.ready && "needsAuth" in feed && feed.needsAuth ? (
        <p className="panel p-4 text-sm leading-6">
          Connectez-vous pour voir les publications des personnes que vous suivez.{" "}
          <Link href="/connexion?next=/?onglet=suivis" className="font-semibold">
            Se connecter
          </Link>
        </p>
      ) : null}

      {feed.ready && feed.posts.length === 0 && !("needsAuth" in feed && feed.needsAuth) ? (
        <div className="panel grid justify-items-start gap-3 p-5">
          <p className="text-lg font-bold">Rien ici pour l&apos;instant</p>
          <p className="text-sm leading-6 text-muted">Publiez le premier twit, la première photo ou la première vidéo.</p>
          <Link href="/publier" className="btn btn-primary">Publier</Link>
        </div>
      ) : null}

      <FeedList key={tab} tab={tab} initial={feed.posts} initialHasMore={feed.hasMore} />
    </div>
  );
}
