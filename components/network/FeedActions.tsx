"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Send } from "lucide-react";
import { toggleSave } from "@/lib/actions/network";
import { toggleLike } from "@/lib/actions/social";
import { ReportButton } from "@/components/network/ReportButton";

export function FeedActions({
  postId,
  kind,
  likeCount,
  commentCount,
  liked,
  saved,
  path,
  showLike = true,
  canSave = true,
}: {
  postId: string;
  kind: "text" | "photo" | "video";
  likeCount: number;
  commentCount: number;
  liked: boolean;
  saved: boolean;
  path: string;
  showLike?: boolean;
  canSave?: boolean;
}) {
  const [state, setState] = useState({ liked, likeCount, saved });
  const [prompt, setPrompt] = useState(false);
  const [note, setNote] = useState("");
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  const next = encodeURIComponent(path);
  const reportType = kind === "text" ? "post" : kind;

  function like() {
    const previous = state;
    setState({ ...state, liked: !state.liked, likeCount: state.likeCount + (state.liked ? -1 : 1) });
    start(async () => {
      const result = await toggleLike("feed", postId, path);
      if (result.auth) {
        setState(previous);
        setPrompt(true);
      } else if (result.error) {
        setState(previous);
        setNote(result.error);
      }
    });
  }

  return (
    <div className="grid gap-2">
      <div className="post-actions">
        {showLike ? (
          <button type="button" className={`tone-like${state.liked ? " is-on" : ""}`} aria-pressed={state.liked} aria-label={state.liked ? "Je n'aime plus" : "J'aime"} onClick={like} disabled={pending}>
            <Heart size={22} fill={state.liked ? "currentColor" : "none"} />
            {state.likeCount}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 text-muted">
            <Heart size={22} />
            {likeCount}
          </span>
        )}
        <Link href={`${path}#interactions`} className="tone-talk" aria-label={`Commentaires : ${commentCount}`}>
          <MessageCircle size={22} />
          {commentCount}
        </Link>
        <button
          type="button"
          className="tone-share"
          onClick={async () => {
            const url = `${window.location.origin}/p/${postId}`;
            if (navigator.share) {
              await navigator.share({ url }).catch(() => undefined);
              return;
            }
            await navigator.clipboard.writeText(url);
            setNote("Lien copié.");
          }}
        >
          <Send size={21} />
          <span className="sr-only">Partager</span>
        </button>
        {canSave ? <button
          type="button"
          className={`tone-save push-end${state.saved ? " is-on" : ""}`}
          aria-pressed={state.saved}
          aria-label={state.saved ? "Retirer des enregistrements" : "Enregistrer"}
          onClick={() => {
            const previous = state.saved;
            setState({ ...state, saved: !state.saved });
            start(async () => {
              const result = await toggleSave(postId);
              if (result.auth) {
                setState((value) => ({ ...value, saved: previous }));
                setPrompt(true);
              } else if (result.error) {
                setState((value) => ({ ...value, saved: previous }));
                setNote(result.error);
              }
            });
          }}
        >
          <Bookmark size={22} fill={state.saved ? "currentColor" : "none"} />
        </button> : null}
        <button type="button" className={canSave ? "" : "push-end"} aria-label="Plus d'options" aria-expanded={reporting} onClick={() => setReporting((value) => !value)}>
          <MoreHorizontal size={22} />
        </button>
      </div>
      {reporting ? (
        <div className="px-4 pb-2">
          <ReportButton targetType={reportType} targetId={postId} path={path} startOpen onClose={() => setReporting(false)} />
        </div>
      ) : null}
      {prompt ? (
        <p className="px-4 text-sm text-ink">
          Connectez-vous pour interagir avec ce contenu.{" "}
          <Link href={`/connexion?next=${next}`} className="font-semibold">
            Se connecter
          </Link>
        </p>
      ) : null}
      {note ? <p className="px-4 pb-3 text-sm text-muted">{note}</p> : null}
    </div>
  );
}
