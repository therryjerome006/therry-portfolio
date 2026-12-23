"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Maximize2, Volume2, VolumeX } from "lucide-react";

// A video in the feed plays without sound while it is on screen, like a moving photo.
// The corner button opens the full-screen mode at this video.
export function FeedVideo({ src, postId, duration }: { src: string; postId: string; duration: number | null }) {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // People who reduce motion start videos themselves.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && entry.intersectionRatio >= 0.6) element.play().catch(() => undefined);
        else element.pause();
      },
      { threshold: [0, 0.6] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="feed-video">
      <video ref={video} src={src} muted={muted} loop playsInline preload="metadata" controls={false} onClick={(event) => (event.currentTarget.paused ? event.currentTarget.play() : event.currentTarget.pause())} />
      <div className="feed-video-bar">
        {duration ? <span className="video-chip">{Math.floor(duration / 60)}:{String(Math.round(duration % 60)).padStart(2, "0")}</span> : <span />}
        <span className="flex gap-1.5">
          <button type="button" className="video-chip is-button" aria-label={muted ? "Activer le son" : "Couper le son"} aria-pressed={!muted} onClick={() => setMuted((value) => !value)}>
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <Link href={`/regarder?v=${postId}`} className="video-chip is-button" aria-label="Regarder en plein écran">
            <Maximize2 size={16} />
          </Link>
        </span>
      </div>
    </div>
  );
}
