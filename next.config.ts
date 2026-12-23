import type { NextConfig } from "next";

function supabaseHostname() {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) return null;
  try {
    return new URL(value).hostname;
  } catch {
    return null;
  }
}

const storageHost = supabaseHostname();

// Public addresses of R2 and B2 (members' photos and videos), current and former.
function mediaHostnames() {
  const values = [process.env.NEXT_PUBLIC_MEDIA_URL_R2, process.env.NEXT_PUBLIC_MEDIA_URL_B2, ...(process.env.NEXT_PUBLIC_MEDIA_URL_PREVIOUS ?? "").split(",")];
  const hosts = new Set<string>();
  for (const value of values) {
    try {
      const url = new URL((value ?? "").trim());
      if (url.protocol === "https:") hosts.add(url.hostname);
    } catch {
      // Unset or invalid: skipped.
    }
  }
  return [...hosts];
}

const mediaHosts = mediaHostnames();

// The Content-Security-Policy is per request: see proxy.ts.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [{ source: "/famille", destination: "/realisations", permanent: true }];
  },
  experimental: {
    proxyClientMaxBodySize: "80mb",
    serverActions: {
      bodySizeLimit: "32mb",
    },
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      ...(storageHost ? [{ protocol: "https" as const, hostname: storageHost, pathname: "/storage/v1/object/public/**" }] : []),
      ...mediaHosts.map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/**" })),
    ],
  },
};

export default nextConfig;
