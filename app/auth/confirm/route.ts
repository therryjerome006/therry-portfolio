import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { safeNext } from "@/lib/social/content";
import { createClient } from "@/lib/supabase/server";

const otpTypes = new Set<EmailOtpType>(["signup", "email", "recovery", "email_change", "invite", "magiclink"]);

// Supabase email templates link here with a token hash. Unlike the PKCE code of
// /auth/callback, a token hash also works when the link is opened on another device.
// Template: {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}
function nextPath(raw: string | null, url: URL) {
  if (!raw) return "/";
  try {
    const target = new URL(raw, url.origin);
    if (target.origin !== url.origin) return "/";
    return safeNext(`${target.pathname}${target.search}`);
  } catch {
    return "/";
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = nextPath(url.searchParams.get("next"), url);

  if (tokenHash && type && otpTypes.has(type)) {
    const supabase = await createClient();
    if (supabase) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/compte/mot-de-passe" : next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/connexion?lien=invalide", url.origin));
}
