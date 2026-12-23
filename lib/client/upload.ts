"use client";

import { prepareUpload } from "@/lib/actions/uploads";
import { browserClient } from "@/lib/supabase/browser";
import { MAX_IMAGE_BYTES } from "@/lib/network/constants";
import { prepareVideo, VideoError } from "@/lib/client/video";

type Kind = "photo" | "video" | "cover" | "avatar";

const maxSide: Record<Kind, number> = { photo: 2048, cover: 2048, avatar: 512, video: 0 };

// Re-encodes a photo as JPEG at a sensible size. Phone photos drop from several MB to a
// few hundred KB, and the re-encode leaves EXIF (GPS position, device) behind.
export async function compressImage(file: File, side: number, quality = 0.85): Promise<File> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
}

export class UploadError extends Error {
  constructor(message: string, readonly auth = false) {
    super(message);
  }
}

// Sends a file straight to storage (the S3 store, or Supabase for profile photos) and returns its
// path and address. Photos are resized first, and videos compressed when over the limit.
export async function uploadFile(value: File, kind: Kind, onProgress?: (label: string) => void) {
  if (kind !== "video" && value.size > MAX_IMAGE_BYTES) throw new UploadError("La photo doit faire moins de 10 Mo.");
  onProgress?.(kind === "video" ? "Lecture de la vidéo…" : "Préparation de la photo…");
  let file: File;
  try {
    file = kind === "video" ? await prepareVideo(value, (percent) => onProgress?.(`Compression de la vidéo… ${percent} %`)) : await compressImage(value, maxSide[kind]);
  } catch (error) {
    throw new UploadError(error instanceof VideoError ? error.message : "Le fichier n'a pas pu être préparé.");
  }
  const prepared = await prepareUpload(kind, file.type, file.size);
  if ("error" in prepared) throw new UploadError(prepared.error, prepared.auth === true);
  onProgress?.(kind === "video" ? "Envoi de la vidéo…" : "Envoi de la photo…");
  const failed = "L'envoi du fichier a échoué. Vérifiez votre connexion et réessayez.";
  if (prepared.target === "s3") {
    // Type and size are part of the signature: the request must carry exactly these.
    const response = await fetch(prepared.url, { method: "PUT", headers: prepared.headers, body: file }).catch(() => null);
    if (!response?.ok) throw new UploadError(failed);
    return { path: prepared.path, url: prepared.publicUrl };
  }
  const supabase = browserClient();
  if (!supabase) throw new UploadError("L'envoi de fichiers n'est pas disponible.");
  const { error } = await supabase.storage.from(prepared.bucket).uploadToSignedUrl(prepared.path, prepared.token, file, {
    contentType: file.type,
  });
  if (error) throw new UploadError(failed);
  return { path: prepared.path, url: prepared.publicUrl };
}

// Sends the file of a form field, then replaces the field with "<field>Upload" (the storage
// path) so the server action receives a few bytes only.
export async function sendFormFile(form: FormData, field: string, kind: Kind, onProgress?: (label: string) => void) {
  const value = form.get(field);
  form.delete(field);
  if (!(value instanceof File) || value.size === 0) return;
  const { path } = await uploadFile(value, kind, onProgress);
  form.set(`${field}Upload`, path);
}
