// Where members' files live, and which storage takes a new one. No server import here:
// the browser uses the public addresses too.

export type StoreId = "supabase" | "r2" | "b2";
export const externalStores = ["r2", "b2"] as const;
export type ExternalStore = (typeof externalStores)[number];

const address = /^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._-]+)*$/i;

function trimmed(value: string | undefined) {
  return value?.trim().replace(/\/+$/, "") ?? "";
}

// Public read addresses of the external storages: "<address>/post-images/…" shows the file.
// Each variable is named in full so Next puts its value in the browser bundle.
export function mediaBases(): Record<ExternalStore, string> {
  const r2 = trimmed(process.env.NEXT_PUBLIC_MEDIA_URL_R2);
  const b2 = trimmed(process.env.NEXT_PUBLIC_MEDIA_URL_B2);
  return { r2: address.test(r2) ? r2 : "", b2: address.test(b2) ? b2 : "" };
}

// Former addresses (after moving a bucket), still shown: comma-separated.
export function previousMediaBases() {
  return (process.env.NEXT_PUBLIC_MEDIA_URL_PREVIOUS ?? "")
    .split(",")
    .map(trimmed)
    .filter((value) => address.test(value));
}

export function supabaseMediaBase() {
  const base = trimmed(process.env.NEXT_PUBLIC_SUPABASE_URL);
  return base ? `${base}/storage/v1/object/public` : "";
}

// Every address our files are read from, with the storage behind it.
export function mediaPrefixes(withPrevious = false): { base: string; store: StoreId | null }[] {
  const bases = mediaBases();
  return [
    ...externalStores.filter((id) => bases[id]).map((id) => ({ base: bases[id], store: id as StoreId })),
    ...(supabaseMediaBase() ? [{ base: supabaseMediaBase(), store: "supabase" as StoreId }] : []),
    // A former address is shown but no longer written to or deleted from.
    ...(withPrevious ? previousMediaBases().map((base) => ({ base, store: null })) : []),
  ];
}

export function hasExternalStore() {
  const bases = mediaBases();
  return externalStores.some((id) => Boolean(bases[id]));
}

export type StoreKind = "image" | "video";

// Who keeps what:
// - Supabase: profile photos, and articles with their cover and inline pictures.
// - Cloudflare R2 and Backblaze B2: photos and videos of posts, never Supabase once one of
//   them is set up. Until then, posts use Supabase so the site keeps working.
// Videos are watched in full and often: R2 first (no fee per view at any volume).
// Photos are small: B2 first (cheapest storage, views free up to 3 times the stored volume).
export const storeOrder: Record<StoreKind, ExternalStore[]> = {
  video: ["r2", "b2"],
  image: ["b2", "r2"],
};

// A storage is filled up to this share of its free quota, to stay clear of any bill.
export const fillLimit = 0.9;

export type StoreSpace = {
  id: StoreId;
  // Bytes in use, or null when unknown (the storage is then skipped).
  used: number | null;
  quota: number;
  maxFile: number;
};

// The storage for a post's photo or video, or null when both are full or unreachable.
export function pickStore(kind: StoreKind, size: number, spaces: StoreSpace[]): ExternalStore | null {
  for (const id of storeOrder[kind]) {
    const space = spaces.find((item) => item.id === id);
    if (!space || space.used === null) continue;
    if (size > space.maxFile) continue;
    if (space.used + size > space.quota * fillLimit) continue;
    return id;
  }
  return null;
}
