import assert from "node:assert/strict";
import test from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co";
process.env.NEXT_PUBLIC_MEDIA_URL_R2 = "https://pub-abc.r2.dev/";
process.env.NEXT_PUBLIC_MEDIA_URL_B2 = "https://media.s3.eu-central-003.backblazeb2.com";
process.env.NEXT_PUBLIC_MEDIA_URL_PREVIOUS = "https://pub-old.r2.dev";
const { articleImagePaths, isStoredArticleImage } = await import("./article-images.ts");
const supabase = "https://x.supabase.co/storage/v1/object/public/article-images";
const r2 = "https://pub-abc.r2.dev/article-images";
const b2 = "https://media.s3.eu-central-003.backblazeb2.com/article-images";
const me = "11111111-1111-1111-1111-111111111111";

test("seules les images envoyées par l'auteur sont acceptées, avec leur stockage", () => {
  assert.deepEqual(articleImagePaths(`a\n\n![](${supabase}/${me}/p.jpg)\n\n![x](${supabase}/${me}/p.jpg)`, me), [{ path: `${me}/p.jpg`, store: "supabase" }]);
  assert.deepEqual(articleImagePaths(`![](${r2}/${me}/q.jpg)\n\n![](${b2}/${me}/r.jpg)`, me), [
    { path: `${me}/q.jpg`, store: "r2" },
    { path: `${me}/r.jpg`, store: "b2" },
  ]);
  for (const body of [
    `![](https://pisteur.com/p.gif)`,
    `![](${supabase}/autre/p.jpg)`,
    `![](${b2}/autre/p.jpg)`,
    `![](https://pub-abc.r2.dev/post-images/${me}/p.jpg)`,
    `<img src="https://pisteur.com/p.gif">`,
    `![](https://x.supabase.co/storage/v1/object/public/avatars/${me}/p.jpg)`,
    // A former address is shown but a new article cannot use it.
    `![](https://pub-old.r2.dev/article-images/${me}/p.jpg)`,
  ]) {
    assert.ok("error" in (articleImagePaths(body, me) as object), body);
  }
  assert.ok("error" in (articleImagePaths(`![](${b2}/${me}/p.jpg)\n`.repeat(21), me) as object));
});

test("l'affichage ne garde que les stockages du site", () => {
  for (const base of [supabase, r2, b2, "https://pub-old.r2.dev/article-images"]) assert.equal(isStoredArticleImage(`${base}/${me}/p.jpg`), true, base);
  assert.equal(isStoredArticleImage("https://pisteur.com/p.gif"), false);
  assert.equal(isStoredArticleImage(`${supabase}/../avatars/p.jpg`), false);
  assert.equal(isStoredArticleImage(`${b2}/../post-videos/p.mp4`), false);
});
