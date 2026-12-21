// Same bucket as articleBucket in lib/network/media.ts (kept apart for the unit tests).
const articleBucket = "article-images";

export const maxArticleImages = 20;

function storageBase() {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? ""}/storage/v1/object/public/`;
}

// Pictures inside members' articles must come from the site's own storage.
export function isStoredArticleImage(src: string) {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) && src.startsWith(`${storageBase()}${articleBucket}/`) && !src.includes("..");
}

// The storage paths of the pictures of an article, or an error if one comes from elsewhere
// or from another account.
export function articleImagePaths(body: string, userId: string): string[] | { error: string } {
  const sources = [
    ...[...body.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map((match) => match[1] ?? ""),
    ...[...body.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/gi)].map((match) => match[1] ?? ""),
  ];
  if (sources.length > maxArticleImages) return { error: `Un article peut contenir ${maxArticleImages} images au plus.` };
  const prefix = `${storageBase()}${articleBucket}/`;
  const paths: string[] = [];
  for (const src of sources) {
    const path = src.startsWith(prefix) ? src.slice(prefix.length) : "";
    if (!path.startsWith(`${userId}/`)) return { error: "Une image de l'article ne vient pas de votre compte. Ajoutez-la avec le bouton Image." };
    paths.push(path);
  }
  return [...new Set(paths)];
}
