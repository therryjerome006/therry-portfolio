import { MAX_AVATAR_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from "@/lib/network/constants";
import { r2Config, r2Delete, r2Get, r2PublicUrl, r2Put } from "@/lib/network/r2";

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

// Where a bucket's files go: R2 when it is set up, except profile photos (Supabase).
function r2For(bucket: string) {
  return bucket === buckets.avatar ? null : r2Config();
}

export function networkFileUrl(bucket: NetworkBucket, path: string) {
  const r2 = r2For(bucket);
  if (r2) return `${r2.publicUrl}/${bucket}/${path}`;
  return `${config().base}/storage/v1/object/public/${bucket}/${path}`;
}

// Bucket and path of a file of ours, from its public URL (R2 or Supabase).
export function networkFileRef(url: string): { bucket: NetworkBucket; path: string; r2: boolean } | null {
  const r2Base = r2PublicUrl();
  const supabaseBase = config().base;
  let rest = "";
  let r2 = false;
  if (r2Base && url.startsWith(`${r2Base}/`)) {
    rest = url.slice(r2Base.length + 1);
    r2 = true;
  } else if (supabaseBase && url.startsWith(`${supabaseBase}/storage/v1/object/public/`)) {
    rest = url.slice(`${supabaseBase}/storage/v1/object/public/`.length);
  } else return null;
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  const bucket = rest.slice(0, slash) as NetworkBucket;
  const path = decodeURIComponent(rest.slice(slash + 1));
  if (!Object.values(buckets).includes(bucket)) return null;
  if (!/^[a-z0-9/_-]+\.[a-z0-9]+$/i.test(path) || path.includes("..")) return null;
  return { bucket, path, r2 };
}

export async function uploadNetworkFile(bucket: NetworkBucket, path: string, body: Buffer, mime: string, upsert = false) {
  if (!/^[a-z0-9/_-]+\.[a-z0-9]+$/i.test(path)) throw new Error("Chemin de fichier invalide.");
  const r2 = r2For(bucket);
  if (r2) {
    // R2 always overwrites; paths carry a fresh UUID, so only a re-upload reaches one twice.
    await r2Put(r2, `${bucket}/${path}`, body, mime);
    return networkFileUrl(bucket, path);
  }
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
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}

// Reads a stored file with the server's rights.
export async function readNetworkFile(bucket: NetworkBucket, path: string, onR2: boolean) {
  const r2 = onR2 ? r2For(bucket) : null;
  if (onR2) return r2 ? r2Get(r2, `${bucket}/${path}`) : null;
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
  if (ref.r2) {
    const r2 = r2Config();
    if (r2) await r2Delete(r2, `${ref.bucket}/${ref.path}`);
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
