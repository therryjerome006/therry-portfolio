import { presignUrl } from "./sigv4.ts";
import { storeHost } from "./store-host.ts";
import { mediaBases, type ExternalStore } from "./store-routing.ts";

// Members' photos, videos and article pictures can live in two S3-compatible storages at
// once, Cloudflare R2 and Backblaze B2, besides Supabase (see docs/stockage-medias.md).
// store-routing.ts picks one per file. A storage without its variables is not used.
//
// Each bucket has folders named after the Supabase buckets:
//   post-images/<user>/<uuid>.jpg   post-videos/<user>/<uuid>.mp4   article-images/<user>/<uuid>.jpg

export type StoreConfig = { id: ExternalStore; host: string; region: string; accessKeyId: string; secretAccessKey: string; bucket: string; publicUrl: string; quota: number };

const gigabyte = 1_073_741_824;

function env(id: ExternalStore) {
  // Named in full: an environment variable is never read from a computed name.
  if (id === "r2") {
    return {
      endpoint: process.env.STORAGE_R2_ENDPOINT,
      region: process.env.STORAGE_R2_REGION,
      bucket: process.env.STORAGE_R2_BUCKET,
      accessKeyId: process.env.STORAGE_R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.STORAGE_R2_SECRET_ACCESS_KEY,
      quotaGb: process.env.STORAGE_R2_QUOTA_GB,
    };
  }
  return {
    endpoint: process.env.STORAGE_B2_ENDPOINT,
    region: process.env.STORAGE_B2_REGION,
    bucket: process.env.STORAGE_B2_BUCKET,
    accessKeyId: process.env.STORAGE_B2_ACCESS_KEY_ID,
    secretAccessKey: process.env.STORAGE_B2_SECRET_ACCESS_KEY,
    quotaGb: process.env.STORAGE_B2_QUOTA_GB,
  };
}

export function storeConfig(id: ExternalStore): StoreConfig | null {
  const values = env(id);
  const host = storeHost(values.endpoint);
  const region = values.region?.trim() || "auto";
  const accessKeyId = values.accessKeyId?.trim() ?? "";
  const secretAccessKey = values.secretAccessKey?.trim() ?? "";
  const bucket = values.bucket?.trim() ?? "";
  const publicUrl = mediaBases()[id];
  // Free tiers: 10 GB on both. Change the variable after taking a paid plan.
  const quotaGb = Number(values.quotaGb ?? 10);
  const quota = Number.isFinite(quotaGb) && quotaGb > 0 ? quotaGb * gigabyte : 10 * gigabyte;
  if (!host || !/^[a-z0-9-]+$/i.test(region) || !accessKeyId || !secretAccessKey || !/^[a-z0-9.-]{3,63}$/.test(bucket) || !publicUrl) return null;
  return { id, host, region, accessKeyId, secretAccessKey, bucket, publicUrl, quota };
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
