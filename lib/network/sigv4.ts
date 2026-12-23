import { createHash, createHmac } from "node:crypto";

// AWS Signature Version 4, query-string form ("presigned URL"). Cloudflare R2 speaks the
// S3 API, so the server signs a short-lived URL and the browser sends the file to it.

export type PresignInput = {
  method: "GET" | "PUT" | "DELETE" | "HEAD";
  host: string;
  // Path of the object, without encoding: "/bucket/folder/file.jpg".
  path: string;
  region: string;
  service: string;
  accessKeyId: string;
  secretAccessKey: string;
  expires: number;
  // Headers the request must carry with these exact values (content-type, content-length…).
  headers?: Record<string, string>;
  date?: Date;
};

// RFC 3986: everything but A-Z a-z 0-9 - _ . ~ is encoded.
function encode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function hmac(key: Buffer | string, value: string) {
  return createHmac("sha256", key).update(value, "utf8").digest();
}

function amzDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function presignUrl(input: PresignInput) {
  const date = input.date ?? new Date();
  const stamp = amzDate(date);
  const day = stamp.slice(0, 8);
  const scope = `${day}/${input.region}/${input.service}/aws4_request`;
  const headers: Record<string, string> = { host: input.host };
  for (const [name, value] of Object.entries(input.headers ?? {})) headers[name.toLowerCase()] = String(value).trim();
  const names = Object.keys(headers).sort();
  const signedHeaders = names.join(";");
  const query: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${input.accessKeyId}/${scope}`,
    "X-Amz-Date": stamp,
    "X-Amz-Expires": String(input.expires),
    "X-Amz-SignedHeaders": signedHeaders,
  };
  const canonicalQuery = Object.keys(query)
    .sort()
    .map((name) => `${encode(name)}=${encode(query[name] ?? "")}`)
    .join("&");
  const canonicalPath = input.path.split("/").map(encode).join("/");
  const canonicalRequest = [
    input.method,
    canonicalPath,
    canonicalQuery,
    names.map((name) => `${name}:${headers[name]}\n`).join(""),
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, createHash("sha256").update(canonicalRequest, "utf8").digest("hex")].join("\n");
  const key = hmac(hmac(hmac(hmac(`AWS4${input.secretAccessKey}`, day), input.region), input.service), "aws4_request");
  const signature = createHmac("sha256", key).update(toSign, "utf8").digest("hex");
  return `https://${input.host}${canonicalPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
