// Host of the S3 store's API, from STORAGE_S3_ENDPOINT:
// "https://s3.us-west-004.backblazeb2.com" → "s3.us-west-004.backblazeb2.com". Empty if unset or invalid.
export function storeHost(value = process.env.STORAGE_S3_ENDPOINT) {
  const host = (value ?? "").trim().replace(/^https:\/\//i, "").replace(/\/+$/, "");
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(host) && host.includes(".") ? host.toLowerCase() : "";
}
