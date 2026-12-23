"use server";

import { isFeedTab } from "@/lib/network/constants";
import { loadFeed } from "@/lib/network/feed";

// The next page of the home feed, asked for as the reader nears the end of it.
export async function moreFeed(tab: string, page: number) {
  if (!isFeedTab(tab) || !Number.isInteger(page) || page < 1 || page > 50) return { posts: [], hasMore: false };
  const feed = await loadFeed(tab, page);
  return { posts: feed.posts, hasMore: feed.hasMore };
}
