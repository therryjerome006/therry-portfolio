import { mediaPrefixes, type StoreId } from "./store-routing.ts";

// Same bucket as buckets.article in lib/network/media.ts (kept apart for the unit tests).
const articleBucket = "article-images";

export const maxArticleImages = 20;

// Pictures inside members' articles must come from the site's own storages (Supabase,
// R2, B2, or a former address that is still shown).
export function isStoredArticleImage(src: string) {
  return !src.includes("..") && mediaPrefixes(true).some(({ base }) => src.startsWith(`${base}/${articleBucket}/`));
}

// The stored pictures of an article and the storage of each, or an error if one comes
// from elsewhere, from a former address or from another account.
export function articleImagePaths(body: string, userId: string): { path: string; store: StoreId }[] | { error: string } {
  const sources = [
    ...[...body.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map((match) => match[1] ?? ""),
    ...[...body.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/gi)].map((match) => match[1] ?? ""),
  ];
  if (sources.length > maxArticleImages) return { error: `Un article peut contenir ${maxArticleImages} images au plus.` };
  const prefixes = mediaPrefixes();
  const found = new Map<string, { path: string; store: StoreId }>();
  for (const src of sources) {
    const place = prefixes.find(({ base }) => src.startsWith(`${base}/${articleBucket}/`));
    const path = place ? src.slice(`${place.base}/${articleBucket}/`.length) : "";
    if (!place?.store || !path.startsWith(`${userId}/`)) return { error: "Une image de l'article ne vient pas de votre compte. Ajoutez-la avec le bouton Image." };
    found.set(src, { path, store: place.store });
  }
  return [...found.values()];
}
