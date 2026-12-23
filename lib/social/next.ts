// Where to go after signing in: a path of this site, never another site.
export function safeNext(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  // Browsers drop tabs and line breaks from addresses, so "/<tab>/site.com" would leave the site.
  if (value.includes("\\") || value.includes("://") || /[\u0000-\u001f\u007f]/.test(value)) return "/";
  return value;
}
