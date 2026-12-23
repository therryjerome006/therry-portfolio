"use client";

import { useEffect, useRef, useState } from "react";
import { PostCard } from "@/components/network/PostCard";
import { moreFeed } from "@/lib/actions/feed";
import type { FeedPost } from "@/lib/network/feed";

// The home feed. Older posts load on their own as the reader nears the end; there is no button.
export function FeedList({ tab, initial, initialHasMore }: { tab: string; initial: FeedPost[]; initialHasMore: boolean }) {
  const [posts, setPosts] = useState(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const page = useRef(1);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasMore) return;
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry?.isIntersecting || busy.current) return;
        busy.current = true;
        setLoading(true);
        try {
          const next = await moreFeed(tab, page.current);
          page.current += 1;
          setPosts((current) => {
            // A post published meanwhile shifts the pages: skip what is already shown.
            const seen = new Set(current.map((post) => post.id));
            return [...current, ...next.posts.filter((post) => !seen.has(post.id))];
          });
          setHasMore(next.hasMore);
        } catch {
          // A failed load is tried again the next time the end comes into view.
        } finally {
          busy.current = false;
          setLoading(false);
        }
      },
      // Start loading well before the last post, so scrolling does not stop.
      { rootMargin: "0px 0px 1200px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [tab, hasMore, posts.length]);

  return (
    <>
      <div className="feed-stack grid grid-cols-1 gap-4">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
      {hasMore ? (
        <div ref={sentinel} className="grid h-16 place-items-center" aria-live="polite">
          {loading ? <span className="feed-spinner" role="status" aria-label="Chargement des publications" /> : null}
        </div>
      ) : null}
    </>
  );
}
