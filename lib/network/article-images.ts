// Same bucket as buckets.article in lib/network/media.ts (kept apart for the unit tests).
const articleBucket = "article-images";

export const maxArticleImages = 20;

const address = /^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._-]+)*$/i;

function trimmed(value: string | undefined) {
  return value?.trim().replace(/\/+$/, "") ?? "";
}

// Where article pictures can live: the S3 store (new files), Supabase (older ones) and,
// after a change of store, the former one (NEXT_PUBLIC_MEDIA_URL_PREVIOUS, shown only).
function storagePrefixes(withPrevious = false) {
  const store = trimmed(process.env.NEXT_PUBLIC_MEDIA_URL);
  const supabase = trimmed(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const previous = withPrevious ? (process.env.NEXT_PUBLIC_MEDIA_URL_PREVIOUS ?? "").split(",").map(trimmed).filter((value) => address.test(value)) : [];
  return [
    ...(address.test(store) ? [{ prefix: `${store}/${articleBucket}/`, external: true }] : []),
    ...(supabase ? [{ prefix: `${supabase}/storage/v1/object/public/${articleBucket}/`, external: false }] : []),
    ...previous.map((value) => ({ prefix: `${value}/${articleBucket}/`, external: true })),
  ];
}

// Pictures inside members' articles must come from the site's own storage.
export function isStoredArticleImage(src: string) {
  return !src.includes("..") && storagePrefixes(true).some(({ prefix }) => src.startsWith(prefix));
}

// The stored pictures of an article, or an error if one comes from elsewhere or from
// another account. external says which storage holds the file.
export function articleImagePaths(body: string, userId: string): { path: string; external: boolean }[] | { error: string } {
  const sources = [
    ...[...body.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map((match) => match[1] ?? ""),
    ...[...body.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/gi)].map((match) => match[1] ?? ""),
  ];
  if (sources.length > maxArticleImages) return { error: `Un article peut contenir ${maxArticleImages} images au plus.` };
  const prefixes = storagePrefixes();
  const found = new Map<string, { path: string; external: boolean }>();
  for (const src of sources) {
    const place = prefixes.find(({ prefix }) => src.startsWith(prefix));
    const path = place ? src.slice(place.prefix.length) : "";
    if (!place || !path.startsWith(`${userId}/`)) return { error: "Une image de l'article ne vient pas de votre compte. Ajoutez-la avec le bouton Image." };
    found.set(src, { path, external: place.external });
  }
  return [...found.values()];
}
