// How a photo or a video sits in its frame, from its own width and height.
//
// The feed frame follows the media's shape between two limits, like a social feed:
// no taller than 4:5 (a standing phone video), no wider than 16:9 (a film).
// Media inside those limits shows whole, with nothing cut.
// Media beyond them is cropped only when the crop is small; otherwise it shows
// whole on a blurred copy of itself, so nothing important is cut off.

export type Fit = "cover" | "contain";
export type Frame = { ratio: number; fit: Fit };

export const feedLimits = { tallest: 4 / 5, widest: 16 / 9 };

/** The share of the media that stays visible when it fills a frame of boxRatio. */
export function visibleShare(mediaRatio: number, boxRatio: number) {
  return mediaRatio < boxRatio ? mediaRatio / boxRatio : boxRatio / mediaRatio;
}

/** Fill the frame when at least `keep` of the media stays visible; otherwise show it whole. */
export function fitIn(mediaRatio: number, boxRatio: number, keep = 0.85): Fit {
  return visibleShare(mediaRatio, boxRatio) >= keep ? "cover" : "contain";
}

/** The frame for a photo or video in the feed. Unknown sizes get the standing 4:5 frame. */
export function feedFrame(width: number, height: number, limits = feedLimits): Frame {
  if (!(width > 0 && height > 0)) return { ratio: limits.tallest, fit: "cover" };
  const media = width / height;
  const ratio = Math.min(limits.widest, Math.max(limits.tallest, media));
  return { ratio, fit: fitIn(media, ratio) };
}
