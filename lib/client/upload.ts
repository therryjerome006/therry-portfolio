"use client";

import { prepareUpload } from "@/lib/actions/uploads";
import { browserClient } from "@/lib/supabase/browser";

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

// Sends the file of a form field straight to Supabase Storage, then replaces the field
// with "<field>Upload" (the storage path) so the server action receives a few bytes only.
export async function sendFormFile(form: FormData, field: string, kind: Kind, onProgress?: (label: string) => void) {
  const value = form.get(field);
  if (!(value instanceof File) || value.size === 0) {
    form.delete(field);
    return;
  }
  onProgress?.(kind === "video" ? "Envoi de la vidéo…" : "Préparation de la photo…");
  const file = kind === "video" ? value : await compressImage(value, maxSide[kind]);
  const prepared = await prepareUpload(kind, file.type, file.size);
  if ("error" in prepared) throw new UploadError(prepared.error, prepared.auth === true);
  const supabase = browserClient();
  if (!supabase) throw new UploadError("L'envoi de fichiers n'est pas disponible.");
  onProgress?.(kind === "video" ? "Envoi de la vidéo…" : "Envoi de la photo…");
  const { error } = await supabase.storage.from(prepared.bucket).uploadToSignedUrl(prepared.path, prepared.token, file, {
    contentType: file.type,
  });
  if (error) throw new UploadError("L'envoi du fichier a échoué. Vérifiez votre connexion et réessayez.");
  form.delete(field);
  form.set(`${field}Upload`, prepared.path);
}
