import { presignUrl } from "./sigv4.ts";
import { storeHost } from "./store-host.ts";

// Members' photos, videos and article pictures live in an S3-compatible bucket: Backblaze
// B2, Cloudflare R2, Tigris… (see docs/stockage-medias.md). Profile photos stay in
// Supabase Storage. Without these variables everything goes to Supabase as before.
//
// One bucket; the first folder repeats the former Supabase bucket name:
//   post-images/<user>/<uuid>.jpg   post-videos/<user>/<uuid>.mp4   article-images/<user>/<uuid>.jpg

export type StoreConfig = { host: string; region: string; accessKeyId: string; secretAccessKey: string; bucket: string; publicUrl: string };

export function storeConfig(): StoreConfig | null {
  const host = storeHost();
  const region = process.env.STORAGE_S3_REGION?.trim() || "auto";
  const accessKeyId = process.env.STORAGE_S3_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.STORAGE_S3_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = process.env.STORAGE_S3_BUCKET?.trim() ?? "";
  const publicUrl = storePublicUrl();
  if (!host || !/^[a-z0-9-]+$/i.test(region) || !accessKeyId || !secretAccessKey || !/^[a-z0-9.-]{3,63}$/.test(bucket) || !publicUrl) return null;
  return { host, region, accessKeyId, secretAccessKey, bucket, publicUrl };
}

// Address where anyone reads the files: "<publicUrl>/post-images/…". Without the trailing slash.
export function storePublicUrl() {
  const value = process.env.NEXT_PUBLIC_MEDIA_URL?.trim().replace(/\/+$/, "") ?? "";
  return /^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._-]+)*$/i.test(value) ? value : "";
}

function objectUrl(config: StoreConfig, method: "GET" | "PUT" | "DELETE", key: string, expires: number, headers?: Record<string, string>) {
  return presignUrl({
    method,
    host: config.host,
    // Path-style addressing: Backblaze, R2 and Tigris all accept it.
    path: `/${config.bucket}/${key}`,
    region: config.region,
    service: "s3",
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    expires,
    headers,
  });
}

export const storeCacheControl = "public, max-age=31536000, immutable";

// URL the browser PUTs the file to. Type and size are signed: the store refuses any other.
export function signStoreUpload(config: StoreConfig, key: string, mime: string, size: number) {
  return {
    url: objectUrl(config, "PUT", key, 600, { "content-type": mime, "content-length": String(size), "cache-control": storeCacheControl }),
    headers: { "content-type": mime, "cache-control": storeCacheControl },
  };
}

export async function storeGet(config: StoreConfig, key: string) {
  const response = await fetch(objectUrl(config, "GET", key, 60), { cache: "no-store" });
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

export async function storePut(config: StoreConfig, key: string, body: Buffer, mime: string) {
  const headers = { "content-type": mime, "cache-control": storeCacheControl };
  const response = await fetch(objectUrl(config, "PUT", key, 300, headers), { method: "PUT", headers, body: new Uint8Array(body) });
  if (!response.ok) throw new Error("L'envoi vers le stockage a échoué.");
}

export async function storeDelete(config: StoreConfig, key: string) {
  await fetch(objectUrl(config, "DELETE", key, 60), { method: "DELETE" });
}
