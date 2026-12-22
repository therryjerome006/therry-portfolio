import assert from "node:assert/strict";
import test from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co";
process.env.NEXT_PUBLIC_R2_PUBLIC_URL = "https://pub-abc.r2.dev/";
const { articleImagePaths, isStoredArticleImage } = await import("./article-images.ts");
const base = "https://x.supabase.co/storage/v1/object/public/article-images";
const r2 = "https://pub-abc.r2.dev/article-images";
const me = "11111111-1111-1111-1111-111111111111";

test("seules les images envoyées par l'auteur sont acceptées", () => {
  assert.deepEqual(articleImagePaths(`a\n\n![](${base}/${me}/p.jpg)\n\n![x](${base}/${me}/p.jpg)`, me), [{ path: `${me}/p.jpg`, r2: false }]);
  assert.deepEqual(articleImagePaths(`![](${r2}/${me}/q.jpg)`, me), [{ path: `${me}/q.jpg`, r2: true }]);
  for (const body of [`![](https://pisteur.com/p.gif)`, `![](${base}/autre/p.jpg)`, `![](${r2}/autre/p.jpg)`, `![](https://pub-abc.r2.dev/post-images/${me}/p.jpg)`, `<img src="https://pisteur.com/p.gif">`, `![](https://x.supabase.co/storage/v1/object/public/avatars/${me}/p.jpg)`]) {
    assert.ok("error" in (articleImagePaths(body, me) as object), body);
  }
  assert.ok("error" in (articleImagePaths(`![](${base}/${me}/p.jpg)\n`.repeat(21), me) as object));
});

test("l'affichage ne garde que le stockage du site", () => {
  assert.equal(isStoredArticleImage(`${base}/${me}/p.jpg`), true);
  assert.equal(isStoredArticleImage(`${r2}/${me}/p.jpg`), true);
  assert.equal(isStoredArticleImage(`${r2}/../post-videos/p.mp4`), false);
  assert.equal(isStoredArticleImage("https://pisteur.com/p.gif"), false);
  assert.equal(isStoredArticleImage(`${base}/../avatars/p.jpg`), false);
});
