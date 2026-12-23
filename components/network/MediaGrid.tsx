import Link from "next/link";
import { Play } from "lucide-react";
import type { FeedPost } from "@/lib/network/feed";

// Photos and videos of a profile as square tiles, three per row. A video opens the
// full-screen mode at that video; a photo opens its post.
export function MediaGrid({ posts, wide = false }: { posts: FeedPost[]; wide?: boolean }) {
  const items = posts.filter((post) => post.media && !post.sensitive);
  if (items.length === 0) return null;
  return (
    <ul className={wide ? "media-grid is-wide" : "media-grid"}>
      {items.map((post) => {
        const video = post.media?.mediaType === "video";
        return (
          <li key={post.id}>
            <Link href={video ? `/regarder?v=${post.id}` : `/p/${post.id}`} aria-label={video ? "Regarder la vidéo" : "Voir la photo"}>
              {video ? (
                // #t=0.5: the browser shows a frame from half a second in, not a black first frame.
                <video src={`${post.media?.url}#t=0.5`} muted playsInline preload="metadata" aria-hidden="true" tabIndex={-1} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.media?.url} alt="" loading="lazy" />
              )}
              {video ? (
                <span className="media-grid-badge" aria-hidden="true">
                  <Play size={14} fill="currentColor" />
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
