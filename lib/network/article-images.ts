// Same bucket as buckets.article in lib/network/media.ts (kept apart for the unit tests).
const articleBucket = "article-images";

export const maxArticleImages = 20;

// Where article pictures can live: Cloudflare R2 (new files) and Supabase (older ones).
function storagePrefixes() {
  const r2 = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim().replace(/\/+$/, "") ?? "";
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
  return [
    ...(/^https:\/\/[a-z0-9.-]+$/i.test(r2) ? [{ prefix: `${r2}/${articleBucket}/`, r2: true }] : []),
    ...(supabase ? [{ prefix: `${supabase}/storage/v1/object/public/${articleBucket}/`, r2: false }] : []),
  ];
}

// Pictures inside members' articles must come from the site's own storage.
export function isStoredArticleImage(src: string) {
  return !src.includes("..") && storagePrefixes().some(({ prefix }) => src.startsWith(prefix));
}

// The stored pictures of an article, or an error if one comes from elsewhere or from
// another account. r2 says which storage holds the file.
export function articleImagePaths(body: string, userId: string): { path: string; r2: boolean }[] | { error: string } {
  const sources = [
    ...[...body.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map((match) => match[1] ?? ""),
    ...[...body.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/gi)].map((match) => match[1] ?? ""),
  ];
  if (sources.length > maxArticleImages) return { error: `Un article peut contenir ${maxArticleImages} images au plus.` };
  const prefixes = storagePrefixes();
  const found = new Map<string, { path: string; r2: boolean }>();
  for (const src of sources) {
    const place = prefixes.find(({ prefix }) => src.startsWith(prefix));
    const path = place ? src.slice(place.prefix.length) : "";
    if (!place || !path.startsWith(`${userId}/`)) return { error: "Une image de l'article ne vient pas de votre compte. Ajoutez-la avec le bouton Image." };
    found.set(src, { path, r2: place.r2 });
  }
  return [...found.values()];
}
