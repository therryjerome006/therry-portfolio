import Link from "next/link";
import { FeedActions } from "@/components/network/FeedActions";
import { FeedImage } from "@/components/network/FeedImage";
import { FeedVideo } from "@/components/network/FeedVideo";
import { SensitiveGate } from "@/components/network/SensitiveGate";
import { Avatar } from "@/components/network/Avatar";
import type { FeedPost } from "@/lib/network/feed";
import { formatAge } from "@/lib/format";

// A post in the feed. Photos and videos take the width with rounded corners; a twit
// without media is set larger, since the words are the whole post.
export function PostCard({ post, detailed = false }: { post: FeedPost; detailed?: boolean }) {
  const path = `/p/${post.id}`;
  const authorHref = post.author.editorial ? `/redaction/${post.author.username}` : `/profil/${post.author.username}`;
  const hasMedia = post.media !== null;

  const text =
    post.body || post.discussion ? (
      <div className="px-4 pt-1">
        {post.body ? <p className={`whitespace-pre-wrap text-ink ${hasMedia ? "text-[15px] leading-6" : "text-[1.15rem] leading-7 tracking-[-0.01em]"}`}>{post.body}</p> : null}
        {post.discussion ? <p className="mt-2 text-sm font-semibold text-accent">{post.discussion}</p> : null}
      </div>
    ) : null;

  const media =
    post.media?.mediaType === "image" ? (
      <Link href={path} className="post-media" aria-label="Ouvrir la publication">
        <FeedImage src={post.media.url} />
      </Link>
    ) : post.media?.mediaType === "video" ? (
      <div className="post-media">
        <FeedVideo src={post.media.url} postId={post.id} duration={post.media.duration} />
      </div>
    ) : null;

  return (
    <article className="post-card">
      <header className="flex items-center gap-3 px-4 pt-3.5">
        <Link href={authorHref} className="shrink-0" aria-label={post.author.displayName}>
          <Avatar name={post.author.displayName} url={post.author.avatarUrl} size={40} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2 text-[15px] leading-5">
            <Link href={authorHref} className="truncate font-bold text-ink">
              {post.author.displayName}
            </Link>
            {post.author.editorial ? <span className="chip shrink-0 px-2 py-0.5 text-[0.7rem] text-accent">Éditorial</span> : null}
            <time dateTime={post.createdAt} className="shrink-0 text-sm text-muted" suppressHydrationWarning>
              {formatAge(post.createdAt)}
            </time>
          </p>
          <p className="truncate text-sm leading-5 text-muted">
            {post.communityName && post.communitySlug ? (
              <Link href={`/communautes/${post.communitySlug}`} className="font-semibold text-ink">
                {post.communityName}
              </Link>
            ) : (
              `@${post.author.username}`
            )}
            {post.schoolName ? `, ${post.schoolName}` : null}
          </p>
        </div>
      </header>
      {post.pending ? (
        <p className="mx-4 mt-3 rounded-2xl bg-[#fff4d6] px-3 py-2 text-sm leading-5 text-[#5c4100]">
          En attente de relecture par l&apos;équipe. Vous seul voyez cette publication pour l&apos;instant.
        </p>
      ) : null}
      <div className="pt-2">
        {post.sensitive ? (
          <div className="px-3">
            <SensitiveGate>
              {media}
              {text}
            </SensitiveGate>
          </div>
        ) : hasMedia ? (
          media
        ) : (
          text
        )}
      </div>
      <FeedActions
        postId={post.id}
        kind={post.kind}
        likeCount={post.likeCount}
        commentCount={post.commentCount}
        liked={post.liked}
        saved={post.saved}
        path={path}
        showLike={!detailed}
        canSave={post.canSave !== false}
      />
      {/* Photos and videos: the caption comes under the actions. */}
      {!post.sensitive && hasMedia && text ? <div className="pb-1">{text}</div> : null}
      <div className="h-3" />
    </article>
  );
}
