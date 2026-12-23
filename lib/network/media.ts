import { MAX_AVATAR_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, SUPABASE_FILE_LIMIT } from "@/lib/network/constants";
import { storeConfig, storeDelete, storeGet, storePut } from "@/lib/network/object-store";
import { forgetFile, registerFile, storeSpaces } from "@/lib/network/store-ledger";
import { externalStores, mediaBases, mediaPrefixes, pickStore, type StoreId, type StoreKind } from "@/lib/network/store-routing";

const buckets = {
  avatar: "avatars",
  image: "post-images",
  video: "post-videos",
  article: "article-images",
} as const;

export type NetworkBucket = (typeof buckets)[keyof typeof buckets];

function config() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
  const key = process.env.SUPABASE_SECRET_KEY || "";
  return { base, key };
}

export function imageKind(buffer: Buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

export function isMp4(buffer: Buffer) {
  return buffer.length > 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp";
}

export function mp4DurationSeconds(buffer: Buffer) {
  const marker = Buffer.from("mvhd");
  const index = buffer.indexOf(marker);
  if (index < 0 || index + 24 > buffer.length) return null;
  const version = buffer[index + 4];
  if (version === 0) {
    const timescale = buffer.readUInt32BE(index + 16);
    const duration = buffer.readUInt32BE(index + 20);
    if (!timescale) return null;
    return duration / timescale;
  }
  if (version === 1 && index + 40 <= buffer.length) {
    const timescale = buffer.readUInt32BE(index + 28);
    const duration = Number(buffer.readBigUInt64BE(index + 32));
    if (!timescale) return null;
    return duration / timescale;
  }
  return null;
}

export function extensionFor(mime: string) {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "video/mp4") return "mp4";
  return "";
}

export type StoredRef = { store: StoreId; bucket: NetworkBucket; path: string };

const pathPattern = /^[a-z0-9/_-]+\.[a-z0-9]+$/i;

export function networkFileUrl(store: StoreId, bucket: NetworkBucket, path: string) {
  if (store === "supabase") return `${config().base}/storage/v1/object/public/${bucket}/${path}`;
  return `${mediaBases()[store]}/${bucket}/${path}`;
}

// Storage, bucket and path of a file of ours, from its public address.
export function networkFileRef(url: string): StoredRef | null {
  const place = mediaPrefixes().find(({ base }) => url.startsWith(`${base}/`));
  if (!place?.store) return null;
  const rest = url.slice(place.base.length + 1);
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  const bucket = rest.slice(0, slash) as NetworkBucket;
  const path = decodeURIComponent(rest.slice(slash + 1));
  if (!Object.values(buckets).includes(bucket)) return null;
  if (!pathPattern.test(path) || path.includes("..")) return null;
  return { store: place.store, bucket, path };
}

function kindOf(bucket: NetworkBucket): StoreKind {
  return bucket === buckets.video ? "video" : "image";
}

// Profile photos and articles (covers and inline pictures) are kept by Supabase only.
export function supabaseOnly(bucket: NetworkBucket) {
  return bucket === buckets.avatar || bucket === buckets.article;
}

// Picks the storage for a new file of this size (see storeOrder in store-routing.ts).
// Posts' photos and videos go to Cloudflare R2 or Backblaze B2; while neither is set up,
// they go to Supabase.
export async function chooseStore(bucket: NetworkBucket, size: number): Promise<StoreId | null> {
  if (supabaseOnly(bucket) || !hasExternalConfig()) return size <= SUPABASE_FILE_LIMIT ? "supabase" : null;
  return pickStore(kindOf(bucket), size, await storeSpaces());
}

// True once Cloudflare R2 or Backblaze B2 is set up on the server.
export function hasExternalConfig() {
  return externalStores.some((id) => storeConfig(id));
}

async function supabasePut(bucket: NetworkBucket, path: string, body: Buffer, mime: string, upsert: boolean) {
  const { base, key } = config();
  if (!base || !key) throw new Error("Ajoutez SUPABASE_SECRET_KEY pour envoyer des fichiers.");
  const response = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      apikey: key,
      "content-type": mime,
      "cache-control": "public, max-age=31536000",
      "x-upsert": upsert ? "true" : "false",
    },
    body: new Uint8Array(body),
  });
  if (!response.ok) throw new Error("L'envoi vers le stockage a échoué.");
}

// Sends a file from the server. Without a storage given, the routing picks one.
export async function uploadNetworkFile(bucket: NetworkBucket, path: string, body: Buffer, mime: string, upsert = false, store?: StoreId) {
  if (!pathPattern.test(path)) throw new Error("Chemin de fichier invalide.");
  const target = store ?? (await chooseStore(bucket, body.length));
  if (!target) throw new Error("L'espace de stockage est plein.");
  if (target === "supabase") {
    await supabasePut(bucket, path, body, mime, upsert);
    return networkFileUrl("supabase", bucket, path);
  }
  const external = storeConfig(target);
  if (!external) throw new Error("Ce stockage n'est pas configuré.");
  const key = `${bucket}/${path}`;
  if (!(await registerFile(key, target, body.length, true))) throw new Error("Le registre des fichiers est indisponible.");
  try {
    await storePut(external, key, body, mime);
  } catch (error) {
    if (!upsert) await forgetFile(key);
    throw error;
  }
  return networkFileUrl(target, bucket, path);
}

// Reads a stored file with the server's rights.
export async function readNetworkFile(store: StoreId, bucket: NetworkBucket, path: string) {
  if (store !== "supabase") {
    const external = storeConfig(store);
    return external ? storeGet(external, `${bucket}/${path}`) : null;
  }
  const { base, key } = config();
  if (!base || !key) return null;
  const response = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
    headers: { authorization: `Bearer ${key}`, apikey: key },
    cache: "no-store",
  });
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

export async function deleteNetworkFile(url: string) {
  const ref = networkFileRef(url);
  if (!ref) return;
  if (ref.store !== "supabase") {
    const external = storeConfig(ref.store);
    const key = `${ref.bucket}/${ref.path}`;
    if (external) await storeDelete(external, key);
    await forgetFile(key);
    return;
  }
  const { base, key } = config();
  if (!base || !key) return;
  await fetch(`${base}/storage/v1/object/${ref.bucket}`, {
    method: "DELETE",
    headers: {
      authorization: `Bearer ${key}`,
      apikey: key,
      "content-type": "application/json",
    },
    body: JSON.stringify({ prefixes: [ref.path] }),
  });
}

export async function readAvatar(file: File) {
  if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) return { error: "La photo de profil doit faire moins de 2 Mo." } as const;
  const body = Buffer.from(await file.arrayBuffer());
  const mime = imageKind(body);
  if (!mime) return { error: "Utilisez une photo JPEG, PNG ou WebP." } as const;
  return { body, mime, extension: extensionFor(mime) } as const;
}

export async function readImage(file: File) {
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) return { error: "La photo doit faire moins de 10 Mo." } as const;
  const body = Buffer.from(await file.arrayBuffer());
  const mime = imageKind(body);
  if (!mime) return { error: "Utilisez une photo JPEG, PNG ou WebP." } as const;
  return { body, mime, extension: extensionFor(mime) } as const;
}

export async function readVideo(file: File) {
  if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) return { error: "La vidéo doit faire moins de 60 Mo." } as const;
  const body = Buffer.from(await file.arrayBuffer());
  if (!isMp4(body)) return { error: "Utilisez une vidéo MP4." } as const;
  const duration = mp4DurationSeconds(body);
  if (duration == null) return { error: "La durée de cette vidéo n'a pas pu être vérifiée." } as const;
  if (duration > MAX_VIDEO_SECONDS) return { error: "Cette vidéo dépasse la durée maximale de 5 minutes." } as const;
  return { body, mime: "video/mp4", extension: "mp4", duration } as const;
}

export { buckets };
