import assert from "node:assert/strict";
import test from "node:test";
import { presignUrl } from "./sigv4.ts";

const keys = { accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" };

// Example of the AWS documentation "Authenticating Requests: Using Query Parameters".
test("la signature suit l'exemple officiel d'AWS", () => {
  const url = presignUrl({
    method: "GET",
    host: "examplebucket.s3.amazonaws.com",
    path: "/test.txt",
    region: "us-east-1",
    service: "s3",
    expires: 86400,
    date: new Date("2013-05-24T00:00:00Z"),
    ...keys,
  });
  assert.equal(
    url,
    "https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404",
  );
});

test("le type et la taille du fichier font partie de la signature", () => {
  const base = { method: "PUT" as const, host: "a.r2.cloudflarestorage.com", path: "/b/post-videos/u/v.mp4", region: "auto", service: "s3", expires: 600, date: new Date("2026-12-22T10:00:00Z"), ...keys };
  const signed = presignUrl({ ...base, headers: { "Content-Type": "video/mp4", "content-length": "1000" } });
  assert.match(signed, /X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost&/);
  assert.notEqual(signed, presignUrl({ ...base, headers: { "Content-Type": "video/mp4", "content-length": "2000" } }));
});
