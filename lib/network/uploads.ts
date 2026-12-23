import { createClient } from "@supabase/supabase-js";
import { MAX_AVATAR_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, SUPABASE_FILE_LIMIT } from "@/lib/network/constants";
import {
  buckets,
  chooseStore,
  deleteNetworkFile,
  extensionFor,
  hasExternalConfig,
  supabaseOnly,
  imageKind,
  isMp4,
  mp4DurationSeconds,
  networkFileUrl,
  readImage,
  readNetworkFile,
  readVideo,
  readAvatar,
  uploadNetworkFile,
  type NetworkBucket,
} from "@/lib/network/media";
import { signStoreUpload, storeConfig } from "@/lib/network/object-store";
import { claimFile, fileStore, registerFile } from "@/lib/network/store-ledger";
import type { ExternalStore, StoreId } from "@/lib/network/store-routing";
import { stripJpegExif } from "@/lib/talents/files";

// Members' files go straight from the browser to storage with a signed URL, so they never
// pass through a Vercel function (about 4.5 MB per request). The server picks the storage
// (Supabase, Cloudflare R2 or Backblaze B2: see chooseStore) and signs the upload, then
// checks the stored file before any post points to it. Profile photos stay in Supabase.

export type UploadKind = "photo" | "video" | "cover" | "avatar";

const rules: Record<UploadKind, { bucket: NetworkBucket; maxBytes: number; mimes: string[] }> = {
  photo: { bucket: buckets.image, maxBytes: MAX_IMAGE_BYTES, mimes: ["image/jpeg", "image/png", "image/webp"] },
  cover: { bucket: buckets.article, maxBytes: MAX_IMAGE_BYTES, mimes: ["image/jpeg", "image/png", "image/webp"] },
  avatar: { bucket: buckets.avatar, maxBytes: MAX_AVATAR_BYTES, mimes: ["image/jpeg", "image/png", "image/webp"] },
  video: { bucket: buckets.video, maxBytes: MAX_VIDEO_BYTES, mimes: ["video/mp4"] },
};

export type StoredMedia = { url: string; mediaType: "image" | "video"; mime: string; size: number; duration: number | null };

export function isUploadKind(value: string): value is UploadKind {
  return value in rules;
}

function storageAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function limitLabel(bytes: number) {
  return `${Math.round(bytes / 1_048_576)} Mo`;
}

export type SignedUpload =
  | { target: "s3"; path: string; url: string; headers: Record<string, string>; publicUrl: string }
  | { target: "supabase"; bucket: string; path: string; token: string; publicUrl: string };

export async function signUpload(userId: string, kind: UploadKind, mime: string, size: number): Promise<SignedUpload | { error: string }> {
  const rule = rules[kind];
  if (!rule.mimes.includes(mime)) {
    return { error: kind === "video" ? "Utilisez une vidéo MP4." : "Utilisez une photo JPEG, PNG ou WebP." };
  }
  if (!Number.isInteger(size) || size <= 0 || size > rule.maxBytes) {
    return { error: `Le fichier doit faire moins de ${limitLabel(rule.maxBytes)}.` };
  }
  const path = `${userId}/${crypto.randomUUID()}.${extensionFor(mime)}`;
  const store = await chooseStore(rule.bucket, size);
  if (store && store !== "supabase") {
    const config = storeConfig(store);
    // The register entry comes first: it holds the room and says where the file went.
    if (config && (await registerFile(`${rule.bucket}/${path}`, store, size, false))) {
      const signed = signStoreUpload(config, `${rule.bucket}/${path}`, mime, size);
      return { target: "s3", path, url: signed.url, headers: signed.headers, publicUrl: networkFileUrl(store, rule.bucket, path) };
    }
    // Posts' files no longer go to Supabase once R2 or B2 is set up.
    return { error: "L'envoi n'est pas disponible pour le moment. Réessayez dans quelques minutes." };
  }
  if (!store) {
    if (size > SUPABASE_FILE_LIMIT && (supabaseOnly(rule.bucket) || !hasExternalConfig())) {
      return { error: `Le fichier doit faire moins de ${limitLabel(SUPABASE_FILE_LIMIT)} pour le moment.` };
    }
    return { error: "L'espace de stockage est plein. Réessayez plus tard." };
  }
  const admin = storageAdmin();
  if (!admin) return { error: "L'envoi de fichiers n'est pas disponible." };
  const { data, error } = await admin.storage.from(rule.bucket).createSignedUploadUrl(path);
  if (error || !data) return { error: "L'envoi n'a pas pu être préparé." };
  return { target: "supabase", bucket: rule.bucket, path, token: data.token, publicUrl: networkFileUrl("supabase", rule.bucket, path) };
}

// Checks a file the browser uploaded with signUpload. Anything wrong deletes it.
// The register says which storage holds it; a file it does not list is in Supabase.
// expected: the storage named by the file's address (article pictures), checked against it.
export async function claimUpload(userId: string, kind: UploadKind, path: string, expected?: StoreId): Promise<StoredMedia | { error: string }> {
  const rule = rules[kind];
  const owned = new RegExp(`^${userId}/[0-9a-f-]{36}\\.(jpg|png|webp|mp4)$`);
  if (!owned.test(path)) return { error: "Ce fichier n'a pas été envoyé par votre compte." };
  const key = `${rule.bucket}/${path}`;
  const registered: ExternalStore | null = kind === "avatar" ? null : await fileStore(key);
  const store: StoreId = registered ?? "supabase";
  if (expected && expected !== store) return { error: "Ce fichier est introuvable. Ajoutez-le à nouveau." };
  const url = networkFileUrl(store, rule.bucket, path);
  const fail = async (error: string) => {
    await deleteNetworkFile(url).catch(() => undefined);
    return { error };
  };
  const body = await readNetworkFile(store, rule.bucket, path);
  if (!body) return { error: "Le fichier envoyé est introuvable. Réessayez." };
  if (body.length === 0 || body.length > rule.maxBytes) return fail(`Le fichier doit faire moins de ${limitLabel(rule.maxBytes)}.`);

  if (kind === "video") {
    if (!isMp4(body)) return fail("Utilisez une vidéo MP4.");
    const duration = mp4DurationSeconds(body);
    if (duration == null) return fail("La durée de cette vidéo n'a pas pu être vérifiée.");
    if (duration > MAX_VIDEO_SECONDS + 0.5) return fail(`Cette vidéo dépasse la durée maximale de ${Math.round(MAX_VIDEO_SECONDS / 60)} minutes.`);
    if (registered) await claimFile(key, body.length);
    return { url, mediaType: "video", mime: "video/mp4", size: body.length, duration };
  }

  const mime = imageKind(body);
  if (!mime || !path.endsWith(`.${extensionFor(mime)}`)) return fail("Utilisez une photo JPEG, PNG ou WebP.");
  let size = body.length;
  if (mime === "image/jpeg") {
    // The browser re-encodes photos, which drops EXIF. This covers clients that skip it,
    // so no GPS position reaches a public bucket.
    const stripped = stripJpegExif(body);
    if (stripped.length !== body.length) {
      try {
        await uploadNetworkFile(rule.bucket, path, stripped, mime, true, store);
        size = stripped.length;
      } catch {
        return fail("La photo n'a pas pu être nettoyée.");
      }
    }
  }
  if (registered) await claimFile(key, size);
  return { url, mediaType: "image", mime, size, duration: null };
}

// Reads the file of a form field: a signed upload ("<field>Upload") or, as a fallback for
// small files, the file itself sent with the form.
export async function mediaFromForm(formData: FormData, field: string, kind: UploadKind, userId: string): Promise<StoredMedia | { error: string } | null> {
  const uploaded = String(formData.get(`${field}Upload`) ?? "");
  if (uploaded) return claimUpload(userId, kind, uploaded);
  const file = formData.get(field);
  if (!(file instanceof File) || file.size === 0) return null;
  const parsed = kind === "video" ? await readVideo(file) : kind === "avatar" ? await readAvatar(file) : await readImage(file);
  if ("error" in parsed && parsed.error) return { error: parsed.error };
  if (!("body" in parsed)) return { error: "Fichier refusé." };
  const body = parsed.mime === "image/jpeg" ? stripJpegExif(parsed.body) : parsed.body;
  try {
    const url = await uploadNetworkFile(rules[kind].bucket, `${userId}/${crypto.randomUUID()}.${parsed.extension}`, body, parsed.mime);
    return { url, mediaType: kind === "video" ? "video" : "image", mime: parsed.mime, size: body.length, duration: "duration" in parsed ? parsed.duration : null };
  } catch {
    return { error: "L'envoi du fichier a échoué." };
  }
}
