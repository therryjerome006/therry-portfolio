import { presignUrl } from "./sigv4.ts";

// Members' photos, videos and article pictures live in a Cloudflare R2 bucket (10 GB free,
// no fee when people watch). Profile photos stay in Supabase Storage. Without the R2
// variables everything goes to Supabase as before.
//
// One bucket; the first folder repeats the former Supabase bucket name:
//   post-images/<user>/<uuid>.jpg   post-videos/<user>/<uuid>.mp4   article-images/<user>/<uuid>.jpg

export type R2Config = { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string; publicUrl: string };

export function r2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = process.env.R2_BUCKET?.trim() ?? "";
  const publicUrl = r2PublicUrl();
  if (!/^[0-9a-f]{32}$/i.test(accountId) || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

// Public address of the bucket (r2.dev or a custom domain), without the trailing slash.
export function r2PublicUrl() {
  const value = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim().replace(/\/+$/, "") ?? "";
  return /^https:\/\/[a-z0-9.-]+$/i.test(value) ? value : "";
}

export function r2Endpoint(accountId: string) {
  return `${accountId}.r2.cloudflarestorage.com`;
}

function objectUrl(config: R2Config, method: "GET" | "PUT" | "DELETE", key: string, expires: number, headers?: Record<string, string>) {
  return presignUrl({
    method,
    host: r2Endpoint(config.accountId),
    path: `/${config.bucket}/${key}`,
    region: "auto",
    service: "s3",
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    expires,
    headers,
  });
}

export const r2CacheControl = "public, max-age=31536000, immutable";

// URL the browser PUTs the file to. Type and size are signed: R2 refuses any other.
export function signR2Upload(config: R2Config, key: string, mime: string, size: number) {
  return {
    url: objectUrl(config, "PUT", key, 600, { "content-type": mime, "content-length": String(size), "cache-control": r2CacheControl }),
    headers: { "content-type": mime, "cache-control": r2CacheControl },
  };
}

export async function r2Get(config: R2Config, key: string) {
  const response = await fetch(objectUrl(config, "GET", key, 60), { cache: "no-store" });
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

export async function r2Put(config: R2Config, key: string, body: Buffer, mime: string) {
  const headers = { "content-type": mime, "cache-control": r2CacheControl };
  const response = await fetch(objectUrl(config, "PUT", key, 300, headers), { method: "PUT", headers, body: new Uint8Array(body) });
  if (!response.ok) throw new Error("L'envoi vers le stockage a échoué.");
}

export async function r2Delete(config: R2Config, key: string) {
  await fetch(objectUrl(config, "DELETE", key, 60), { method: "DELETE" });
}
