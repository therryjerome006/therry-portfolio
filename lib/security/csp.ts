type Options = { nonce: string; supabaseUrl?: string; r2AccountId?: string; dev?: boolean };

// What a page may load. Only scripts carrying this request's nonce run, so a script slipped
// into a post, a name or an article does nothing even if an escaping bug lets it through.
export function contentSecurityPolicy({ nonce, supabaseUrl, r2AccountId, dev = false }: Options) {
  let supabase: string[] = [];
  try {
    const url = new URL(supabaseUrl ?? "");
    supabase = [url.origin, url.origin.replace(/^http/, "ws")];
  } catch {
    // Without Supabase the site still renders its static parts.
  }
  // The browser sends members' photos and videos straight to the Cloudflare R2 bucket.
  const r2 = /^[0-9a-f]{32}$/i.test(r2AccountId?.trim() ?? "") ? [`https://${r2AccountId?.trim()}.r2.cloudflarestorage.com`] : [];
  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])]],
    // The article editor, the code editor and React style attributes write inline styles.
    ["style-src", ["'self'", "'unsafe-inline'"]],
    // Articles and Google avatars show images from other sites.
    ["img-src", ["'self'", "data:", "blob:", "https:"]],
    ["media-src", ["'self'", "blob:", "https:"]],
    ["font-src", ["'self'", "data:"]],
    ["connect-src", ["'self'", ...supabase, ...r2, "https://api.pwnedpasswords.com", ...(dev ? ["ws:"] : [])]],
    ["frame-src", ["https://challenges.cloudflare.com", "https://www.youtube-nocookie.com", "https://player.vimeo.com"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
  return directives.map(([name, values]) => `${name} ${values.join(" ")}`).join("; ");
}
