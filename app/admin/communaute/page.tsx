import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { removeCommentAsAdmin } from "@/lib/actions/moderation";
import { communityStats } from "@/lib/social/admin";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const targets: Record<string, (id: string) => string> = {
  article: (id) => `/blog/${id}`,
  project: (id) => `/projects/${id}`,
  media: (id) => `/media`,
  post: (id) => `/realisations`,
};

export default async function CommunityPage() {
  await requireAdmin();
  const stats = await communityStats();

  return (
    <div>
      <div className="">
        <h1 className="text-3xl font-bold text-ink">Interactions</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
          Les visiteurs aiment et commentent. La publication des articles, réalisations et médias reste dans l&apos;administration.
        </p>
      </div>
      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        <li className="panel px-4 py-4">
          <p className="text-sm text-muted">Profils</p>
          <p className="text-3xl font-bold">{stats.profiles}</p>
        </li>
        <li className="panel px-4 py-4">
          <p className="text-sm text-muted">Commentaires</p>
          <p className="text-3xl font-bold">{stats.comments}</p>
        </li>
        <li className="panel px-4 py-4">
          <p className="text-sm text-muted">J&apos;aime</p>
          <p className="text-3xl font-bold">{stats.likes}</p>
        </li>
      </ul>
      {stats.commentsList.length === 0 ? (
        <div className="mt-6 panel px-6 py-12 text-center">
          <p className="text-lg font-bold">Aucun commentaire pour le moment.</p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3">
          {stats.commentsList.map((comment) => (
            <li key={comment.id} className="panel px-4 py-4">
              <p className="text-xs font-bold text-accent">
                {comment.author} · {comment.contentType} · {formatDate(comment.createdAt)}
              </p>
              <p className="mt-2 text-sm leading-6 text-ink">{comment.body}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={targets[comment.contentType]?.(comment.contentId) ?? "/"} className="btn btn-line h-10 min-h-0 px-3">
                  Voir
                </Link>
                <form action={removeCommentAsAdmin}>
                  <input type="hidden" name="id" value={comment.id} />
                  <button type="submit" className="btn h-10 min-h-0 border border-danger/40 bg-surface px-3 text-sm text-danger">
                    Supprimer
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
