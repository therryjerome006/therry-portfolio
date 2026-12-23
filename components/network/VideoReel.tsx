"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, ChevronUp, Heart, MessageCircle, Pause, Send, Volume2, VolumeX } from "lucide-react";
import { Avatar } from "@/components/network/Avatar";
import { fitIn } from "@/lib/client/media-frame";
import { moreVideos } from "@/lib/actions/reel";
import { toggleLike } from "@/lib/actions/social";
import type { FeedPost } from "@/lib/network/feed";
import { formatAge } from "@/lib/format";

type Controls = { toggle: () => void };

// Full-screen videos, one per screen. Scrolling (or the arrows, or J and K) moves to the
// next one; the video on screen plays, the others wait. Sound stays as the viewer left it.
export function VideoReel({ initial, next }: { initial: FeedPost[]; next: string | null }) {
  const [posts, setPosts] = useState(initial);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const controls = useRef(new Map<number, Controls>());
  const cursor = useRef(next);
  const loading = useRef(false);

  const loadMore = useCallback(async () => {
    if (loading.current || !cursor.current) return;
    loading.current = true;
    try {
      const result = await moreVideos(cursor.current);
      cursor.current = result.next;
      setPosts((current) => {
        const seen = new Set(current.map((post) => post.id));
        return [...current, ...result.posts.filter((post) => !seen.has(post.id))];
      });
    } finally {
      loading.current = false;
    }
  }, []);

  // The slide most on screen is the active one; near the end, the next videos load.
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.6) continue;
          const index = Number((entry.target as HTMLElement).dataset.index);
          setActive(index);
          if (index >= root.children.length - 3) void loadMore();
        }
      },
      { root, threshold: [0.6] },
    );
    for (const child of Array.from(root.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [posts.length, loadMore]);

  const goTo = useCallback((index: number) => {
    const target = list.current?.children[index];
    target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (event.key === "ArrowDown" || event.key === "j") {
        event.preventDefault();
        goTo(Math.min(active + 1, posts.length - 1));
      } else if (event.key === "ArrowUp" || event.key === "k") {
        event.preventDefault();
        goTo(Math.max(active - 1, 0));
      } else if (event.key === "m") {
        setMuted((value) => !value);
      } else if (event.key === " ") {
        event.preventDefault();
        controls.current.get(active)?.toggle();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, posts.length, goTo]);

  if (posts.length === 0) {
    return (
      <div className="reel">
        <div className="reel-slide">
          <div className="grid max-w-xs justify-items-center gap-4 px-6 text-center text-white">
            <p className="text-2xl font-bold">Aucune vidéo pour l&apos;instant</p>
            <p className="text-sm leading-6 text-white/70">Les vidéos publiées par la communauté s&apos;afficheront ici, en plein écran.</p>
            <Link href="/publier?type=video" className="btn btn-primary">
              Publier une vidéo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="reel-wrap">
      <h1 className="sr-only">Regarder les vidéos</h1>
      <div ref={list} className="reel" aria-label="Vidéos">
        {posts.map((post, index) => (
          <Slide
            key={post.id}
            post={post}
            index={index}
            active={index === active}
            near={Math.abs(index - active) <= 1}
            muted={muted}
            onMute={() => setMuted((value) => !value)}
            register={(handle) => {
              if (handle) controls.current.set(index, handle);
              else controls.current.delete(index);
            }}
          />
        ))}
      </div>
      <div className="reel-steps" aria-label="Changer de vidéo">
        <button type="button" onClick={() => goTo(Math.max(active - 1, 0))} disabled={active === 0} aria-label="Vidéo précédente">
          <ChevronUp size={22} />
        </button>
        <button type="button" onClick={() => goTo(Math.min(active + 1, posts.length - 1))} disabled={active >= posts.length - 1} aria-label="Vidéo suivante">
          <ChevronDown size={22} />
        </button>
      </div>
    </div>
  );
}

function Slide({
  post,
  index,
  active,
  near,
  muted,
  onMute,
  register,
}: {
  post: FeedPost;
  index: number;
  active: boolean;
  near: boolean;
  muted: boolean;
  onMute: () => void;
  register: (handle: Controls | null) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const tapTimer = useRef<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLCanvasElement>(null);
  // A video close to the screen's shape fills it; others show whole on a blurred copy.
  // Until the size is known: whole.
  const [cover, setCover] = useState(false);
  const [revealed, setRevealed] = useState(!post.sensitive);
  const [expanded, setExpanded] = useState(false);
  const [burst, setBurst] = useState(0);
  const [like, setLike] = useState({ liked: post.liked, count: post.likeCount });
  const [note, setNote] = useState("");
  const [, start] = useTransition();
  const authorHref = post.author.editorial ? `/redaction/${post.author.username}` : `/profil/${post.author.username}`;

  const toggle = useCallback(() => {
    const element = video.current;
    if (!element) return;
    if (element.paused) element.play().catch(() => undefined);
    else element.pause();
  }, []);

  const fit = useCallback(() => {
    const element = video.current;
    const frame = box.current;
    if (!element?.videoWidth || !frame?.clientHeight) return;
    setCover(fitIn(element.videoWidth / element.videoHeight, frame.clientWidth / frame.clientHeight, 0.8) === "cover");
  }, []);

  function paint(element: HTMLVideoElement) {
    const canvas = backdrop.current;
    if (!canvas || element.readyState < 2) return;
    try {
      canvas.getContext("2d")?.drawImage(element, 0, 0, canvas.width, canvas.height);
    } catch {
      // A frame that cannot be drawn leaves the plain dark background.
    }
  }

  // Turning the phone or resizing the window changes the screen's shape.
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit]);

  useEffect(() => {
    register({ toggle });
    return () => register(null);
  }, [register, toggle]);

  // Only the video on screen plays; one that leaves the screen starts over next time.
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (active && revealed) {
      element.play().catch(() => undefined);
    } else {
      element.pause();
      if (!active) element.currentTime = 0;
    }
  }, [active, revealed]);

  function sendLike(force?: boolean) {
    if (force && like.liked) return;
    const previous = like;
    setLike({ liked: !like.liked, count: like.count + (like.liked ? -1 : 1) });
    start(async () => {
      const result = await toggleLike("feed", post.id, "/regarder");
      if (result.auth || result.error) {
        setLike(previous);
        setNote(result.auth ? "auth" : result.error ?? "");
      }
    });
  }

  // One tap pauses or plays; two quick taps like the video.
  function onTap() {
    if (tapTimer.current !== null) {
      window.clearTimeout(tapTimer.current);
      tapTimer.current = null;
      setBurst((value) => value + 1);
      sendLike(true);
      return;
    }
    tapTimer.current = window.setTimeout(() => {
      tapTimer.current = null;
      toggle();
    }, 260);
  }

  async function share() {
    const url = `${window.location.origin}/p/${post.id}`;
    if (navigator.share) {
      await navigator.share({ url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setNote("Lien copié.");
  }

  return (
    <section className="reel-slide" data-index={index} aria-label={`Vidéo de ${post.author.displayName}`}>
      <div ref={box} className={`reel-frame${cover ? "" : " is-contain"}`}>
        <canvas ref={backdrop} width={24} height={24} className="media-backdrop" aria-hidden="true" />
        <video
          ref={video}
          src={near ? post.media?.url : undefined}
          className={cover ? "is-cover" : "is-contain"}
          muted={muted}
          loop
          playsInline
          preload={near ? "auto" : "none"}
          onLoadedMetadata={fit}
          onCanPlay={fit}
          onLoadedData={(event) => paint(event.currentTarget)}
          onPlaying={(event) => paint(event.currentTarget)}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onTimeUpdate={(event) => {
            const element = event.currentTarget;
            setProgress(element.duration ? element.currentTime / element.duration : 0);
          }}
          onClick={onTap}
        />

        {paused && active && revealed ? (
          <span className="reel-paused" aria-hidden="true">
            <Pause size={34} fill="currentColor" />
          </span>
        ) : null}
        {burst ? (
          <span key={burst} className="reel-burst" aria-hidden="true">
            <Heart size={96} fill="currentColor" />
          </span>
        ) : null}

        {!revealed ? (
          <div className="reel-gate">
            <p className="text-lg font-bold">Contenu sensible</p>
            <p className="text-sm leading-6 text-white/75">Cette vidéo aborde un sujet réservé aux 18 ans et plus.</p>
            <button type="button" className="btn btn-primary" onClick={() => setRevealed(true)}>
              Afficher la vidéo
            </button>
          </div>
        ) : null}

        <div className="reel-top">
          <span className="text-lg font-bold">Regarder</span>
          <button type="button" className="reel-round" onClick={onMute} aria-label={muted ? "Activer le son" : "Couper le son"} aria-pressed={!muted}>
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>

        <div className="reel-info">
          <Link href={authorHref} className="flex items-center gap-2.5 font-bold">
            <Avatar name={post.author.displayName} url={post.author.avatarUrl} size={36} />
            <span className="truncate">{post.author.displayName}</span>
            <time dateTime={post.createdAt} className="text-sm font-normal text-white/70" suppressHydrationWarning>
              {formatAge(post.createdAt)}
            </time>
          </Link>
          {post.body ? (
            <button type="button" className={`reel-caption${expanded ? " is-open" : ""}`} onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
              {post.body}
            </button>
          ) : null}
          {post.communityName && post.communitySlug ? (
            <Link href={`/communautes/${post.communitySlug}`} className="chip w-fit bg-white/15 text-white">
              {post.communityName}
            </Link>
          ) : null}
          {note ? (
            <p className="text-sm text-white/85" role="status">
              {note === "auth" ? (
                <>
                  <Link href="/connexion?next=/regarder" className="font-semibold underline">
                    Connectez-vous
                  </Link>{" "}
                  pour aimer cette vidéo.
                </>
              ) : (
                note
              )}
            </p>
          ) : null}
        </div>

        <div className="reel-actions">
          <button type="button" className={like.liked ? "is-liked" : undefined} onClick={() => sendLike()} aria-pressed={like.liked} aria-label={like.liked ? "Je n'aime plus" : "J'aime"}>
            <span className="reel-round">
              <Heart size={26} fill={like.liked ? "currentColor" : "none"} />
            </span>
            {like.count}
          </button>
          <Link href={`/p/${post.id}#interactions`} aria-label={`Commentaires : ${post.commentCount}`}>
            <span className="reel-round">
              <MessageCircle size={26} />
            </span>
            {post.commentCount}
          </Link>
          <button type="button" onClick={share} aria-label="Partager">
            <span className="reel-round">
              <Send size={24} />
            </span>
            Partager
          </button>
        </div>

        <div className="reel-progress" role="progressbar" aria-label="Lecture" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
    </section>
  );
}
