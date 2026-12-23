"use server";

import { loadVideoReel } from "@/lib/network/feed";

// Next videos of the full-screen mode, as the viewer nears the end of the list.
export async function moreVideos(before: string) {
  if (typeof before !== "string" || Number.isNaN(Date.parse(before))) return { posts: [], next: null };
  return loadVideoReel(before);
}
