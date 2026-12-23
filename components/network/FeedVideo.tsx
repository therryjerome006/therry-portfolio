"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Maximize2, Volume2, VolumeX } from "lucide-react";
import { feedFrame, type Frame } from "@/lib/client/media-frame";

// A video in the feed plays without sound while it is on screen, like a moving photo.
// Its frame follows the video's shape; a video too tall or too wide for the feed shows
// whole on a blurred copy of itself instead of being cut. The corner button opens the
// full-screen mode at this video.
export function FeedVideo({ src, postId, duration }: { src: string; postId: string; duration: number | null }) {
  const video = useRef<HTMLVideoElement>(null);
  const backdrop = useRef<HTMLCanvasElement>(null);
  const [muted, setMuted] = useState(true);
  const [frame, setFrame] = useState<Frame | null>(null);

  function measure(element: HTMLVideoElement) {
    if (element.videoWidth) setFrame(feedFrame(element.videoWidth, element.videoHeight));
  }

  // One small frame of the video, blurred by CSS, fills the space around a video shown whole.
  function paint(element: HTMLVideoElement) {
    const canvas = backdrop.current;
    if (!canvas || element.readyState < 2) return;
    try {
      canvas.getContext("2d")?.drawImage(element, 0, 0, canvas.width, canvas.height);
    } catch {
      // A frame that cannot be drawn leaves the plain dark background.
    }
  }

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // The size may have loaded before this page became interactive.
    if (element.readyState >= 1 && element.videoWidth) {
      const size = feedFrame(element.videoWidth, element.videoHeight);
      queueMicrotask(() => setFrame(size));
    }
    if (element.readyState >= 2) paint(element);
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

  const contain = frame?.fit === "contain";

  return (
    <div className={`feed-video${contain ? " is-contain" : ""}`} style={frame ? { aspectRatio: String(frame.ratio) } : undefined}>
      <canvas ref={backdrop} width={24} height={24} className="media-backdrop" aria-hidden="true" />
      <video
        ref={video}
        src={src}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        controls={false}
        onLoadedMetadata={(event) => measure(event.currentTarget)}
        onLoadedData={(event) => paint(event.currentTarget)}
        onPlaying={(event) => paint(event.currentTarget)}
        onClick={(event) => (event.currentTarget.paused ? event.currentTarget.play() : event.currentTarget.pause())}
      />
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
