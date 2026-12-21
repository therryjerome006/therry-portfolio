import { createClient } from "@supabase/supabase-js";
import { MAX_AVATAR_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from "@/lib/network/constants";
import {
  buckets,
  deleteNetworkFile,
  extensionFor,
  imageKind,
  isMp4,
  mp4DurationSeconds,
  readImage,
  readVideo,
  readAvatar,
  uploadNetworkFile,
  type NetworkBucket,
} from "@/lib/network/media";
import { stripJpegExif } from "@/lib/talents/files";

// Members' files go straight from the browser to Supabase Storage with a signed URL, so
// they never pass through a Vercel function (about 4.5 MB per request). The server signs
// the upload, then checks the stored file before any post points to it.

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

function publicUrl(bucket: string, path: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}

function limitLabel(bytes: number) {
  return `${Math.round(bytes / 1_048_576)} Mo`;
}

export async function signUpload(userId: string, kind: UploadKind, mime: string, size: number) {
  const rule = rules[kind];
  if (!rule.mimes.includes(mime)) {
    return { error: kind === "video" ? "Utilisez une vidéo MP4." : "Utilisez une photo JPEG, PNG ou WebP." } as const;
  }
  if (!Number.isFinite(size) || size <= 0 || size > rule.maxBytes) {
    return { error: `Le fichier doit faire moins de ${limitLabel(rule.maxBytes)}.` } as const;
  }
  const admin = storageAdmin();
  if (!admin) return { error: "L'envoi de fichiers n'est pas disponible." } as const;
  const path = `${userId}/${crypto.randomUUID()}.${extensionFor(mime)}`;
  const { data, error } = await admin.storage.from(rule.bucket).createSignedUploadUrl(path);
  if (error || !data) return { error: "L'envoi n'a pas pu être préparé." } as const;
  return { bucket: rule.bucket, path, token: data.token } as const;
}

async function download(bucket: string, path: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
  const key = process.env.SUPABASE_SECRET_KEY || "";
  if (!base || !key) return null;
  const response = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
    headers: { authorization: `Bearer ${key}`, apikey: key },
    cache: "no-store",
  });
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

// Checks a file the browser uploaded with signUpload. Anything wrong deletes it.
export async function claimUpload(userId: string, kind: UploadKind, path: string): Promise<StoredMedia | { error: string }> {
  const rule = rules[kind];
  const owned = new RegExp(`^${userId}/[0-9a-f-]{36}\\.(jpg|png|webp|mp4)$`);
  if (!owned.test(path)) return { error: "Ce fichier n'a pas été envoyé par votre compte." };
  const url = publicUrl(rule.bucket, path);
  const fail = async (error: string) => {
    await deleteNetworkFile(url).catch(() => undefined);
    return { error };
  };
  const body = await download(rule.bucket, path);
  if (!body) return { error: "Le fichier envoyé est introuvable. Réessayez." };
  if (body.length === 0 || body.length > rule.maxBytes) return fail(`Le fichier doit faire moins de ${limitLabel(rule.maxBytes)}.`);

  if (kind === "video") {
    if (!isMp4(body)) return fail("Utilisez une vidéo MP4.");
    const duration = mp4DurationSeconds(body);
    if (duration == null) return fail("La durée de cette vidéo n'a pas pu être vérifiée.");
    if (duration > MAX_VIDEO_SECONDS + 0.5) return fail(`Cette vidéo dépasse la durée maximale de ${Math.round(MAX_VIDEO_SECONDS / 60)} minutes.`);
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
        await uploadNetworkFile(rule.bucket, path, stripped, mime, true);
        size = stripped.length;
      } catch {
        return fail("La photo n'a pas pu être nettoyée.");
      }
    }
  }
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
