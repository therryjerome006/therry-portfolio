// Host of a storage's S3 API: "https://s3.us-west-004.backblazeb2.com" →
// "s3.us-west-004.backblazeb2.com". Empty if unset or invalid.
export function storeHost(value: string | undefined) {
  const host = (value ?? "").trim().replace(/^https:\/\//i, "").replace(/\/+$/, "");
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(host) && host.includes(".") ? host.toLowerCase() : "";
}

// API hosts the browser sends files to (Content-Security-Policy).
export function uploadHosts() {
  return [storeHost(process.env.STORAGE_R2_ENDPOINT), storeHost(process.env.STORAGE_B2_ENDPOINT)].filter(Boolean);
}
