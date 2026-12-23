import assert from "node:assert/strict";
import test from "node:test";
import { passwordLeaked, passwordProblem } from "../auth/password.ts";
import { safeNext } from "../social/next.ts";
import { contentSecurityPolicy } from "./csp.ts";

test("les mots de passe faibles sont refusés", () => {
  for (const value of ["court", "aaaaaaaaaaaa", "1234567890", "Motdepasse2026!", "azertyuiop", "MarieClaire99", "jean.dupont-2026"]) {
    assert.notEqual(passwordProblem(value, ["Marie", "jean.dupont@exemple.com"]), "", value);
  }
  assert.notEqual(passwordProblem("é".repeat(5) + "abcdefgh".repeat(9)), "");
});

test("une phrase simple est acceptée", () => {
  for (const value of ["trois chats bleus", "Le café de midi", "k7#vQ2!mzP"]) assert.equal(passwordProblem(value, ["Marie", "Al", ""]), "", value);
});

test("la fuite est détectée sans envoyer le mot de passe, et une panne ne bloque pas", async () => {
  let asked = "";
  const answer = (body: string, ok = true) =>
    (async (url: string) => {
      asked = url;
      return new Response(body, { status: ok ? 200 : 500 });
    }) as unknown as typeof fetch;
  // SHA-1("password") = 5BAA6 1E4C9B93F3F0682250B6CF8331B7EE68FD8
  assert.equal(await passwordLeaked("password", answer("AAAA:1\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:42")), true);
  assert.equal(asked, "https://api.pwnedpasswords.com/range/5BAA6");
  assert.equal(await passwordLeaked("password", answer("1E4C9B93F3F0682250B6CF8331B7EE68FD8:0")), false);
  assert.equal(await passwordLeaked("password", answer("", false)), false);
  assert.equal(await passwordLeaked("password", (async () => { throw new Error("hors ligne"); }) as unknown as typeof fetch), false);
});

test("après connexion, on reste toujours sur le site", () => {
  for (const value of ["//mal.com", "/\t/mal.com", "/\n/mal.com", "/\\mal.com", "https://mal.com", "/a://b", "", null, "mal.com"]) {
    const target = new URL(safeNext(value), "https://site.test");
    assert.equal(target.origin, "https://site.test", JSON.stringify(value));
  }
  assert.equal(safeNext("/articles/ecrire?x=1"), "/articles/ecrire?x=1");
});

test("la politique n'autorise que les scripts du site", () => {
  const policy = contentSecurityPolicy({ nonce: "abc", supabaseUrl: "https://x.supabase.co" });
  assert.match(policy, /script-src 'self' 'nonce-abc' 'strict-dynamic';/);
  assert.match(policy, /connect-src 'self' https:\/\/x\.supabase\.co wss:\/\/x\.supabase\.co /);
  assert.doesNotMatch(policy, /unsafe-eval/);
});

test("les envois directs ne visent que les stockages configurés", () => {
  const policy = contentSecurityPolicy({ nonce: "n", uploadHosts: ["abc.r2.cloudflarestorage.com", "s3.eu-central-003.backblazeb2.com"] });
  assert.match(policy, /connect-src 'self' https:\/\/abc\.r2\.cloudflarestorage\.com https:\/\/s3\.eu-central-003\.backblazeb2\.com /);
  assert.doesNotMatch(contentSecurityPolicy({ nonce: "n", uploadHosts: ["evil.com x", "*"] }), /evil|\*/);
});
