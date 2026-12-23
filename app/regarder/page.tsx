import type { Metadata } from "next";
import { VideoReel } from "@/components/network/VideoReel";
import { loadPost, loadVideoReel } from "@/lib/network/feed";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Regarder",
  description: "Les vidéos de TY Space en plein écran, l'une après l'autre.",
};

// ?v=<id> opens the mode at this video (the full-screen button of a video in the feed).
export default async function WatchPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams;
  const [reel, first] = await Promise.all([loadVideoReel(), v && /^[0-9a-f-]{36}$/i.test(v) ? loadPost(v) : Promise.resolve(null)]);
  const start = first?.media?.mediaType === "video" && !first.pending ? first : null;
  const posts = start ? [start, ...reel.posts.filter((post) => post.id !== start.id)] : reel.posts;
  return <VideoReel initial={posts} next={reel.next} />;
}
