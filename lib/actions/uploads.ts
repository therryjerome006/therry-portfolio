"use server";

import { isUploadKind, signUpload } from "@/lib/network/uploads";
import { createClient } from "@/lib/supabase/server";

export type PreparedUpload = { bucket: string; path: string; token: string } | { error: string; auth?: boolean };

export async function prepareUpload(kind: string, mime: string, size: number): Promise<PreparedUpload> {
  if (!isUploadKind(kind)) return { error: "Type de fichier inconnu." };
  const supabase = await createClient();
  if (!supabase) return { error: "L'envoi de fichiers n'est pas disponible." };
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Connectez-vous pour envoyer un fichier.", auth: true };
  const { data: profile } = await supabase.from("profiles").select("suspended_at").eq("id", data.user.id).maybeSingle();
  if (profile?.suspended_at) return { error: "Ce compte est suspendu." };
  return signUpload(data.user.id, kind, String(mime), Number(size));
}
