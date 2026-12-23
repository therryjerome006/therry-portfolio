"use client";

import { useEffect, useRef, useState } from "react";
import { feedFrame, type Frame } from "@/lib/client/media-frame";

// A photo in the feed: its frame follows the photo's shape, and a photo too tall or too
// wide shows whole on a blurred copy of itself instead of being cut.
export function FeedImage({ src }: { src: string }) {
  const image = useRef<HTMLImageElement>(null);
  const [frame, setFrame] = useState<Frame | null>(null);

  useEffect(() => {
    const element = image.current;
    // The photo may have loaded before this page became interactive.
    if (element?.complete && element.naturalWidth) {
      const size = feedFrame(element.naturalWidth, element.naturalHeight);
      queueMicrotask(() => setFrame(size));
    }
  }, []);

  const contain = frame?.fit === "contain";

  return (
    <span className={`feed-image${contain ? " is-contain" : ""}`} style={frame ? { aspectRatio: String(frame.ratio) } : undefined}>
      {contain ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="media-backdrop" aria-hidden="true" />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={image}
        src={src}
        alt=""
        loading="lazy"
        onLoad={(event) => setFrame(feedFrame(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight))}
      />
    </span>
  );
}
