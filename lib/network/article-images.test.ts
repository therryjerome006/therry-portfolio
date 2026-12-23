import assert from "node:assert/strict";
import test from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co";
process.env.NEXT_PUBLIC_MEDIA_URL = "https://media.s3.eu-central-003.backblazeb2.com/";
process.env.NEXT_PUBLIC_MEDIA_URL_PREVIOUS = "https://pub-old.r2.dev";
const { articleImagePaths, isStoredArticleImage } = await import("./article-images.ts");
const base = "https://x.supabase.co/storage/v1/object/public/article-images";
const store = "https://media.s3.eu-central-003.backblazeb2.com/article-images";
const me = "11111111-1111-1111-1111-111111111111";

test("seules les images envoyées par l'auteur sont acceptées", () => {
  assert.deepEqual(articleImagePaths(`a\n\n![](${base}/${me}/p.jpg)\n\n![x](${base}/${me}/p.jpg)`, me), [{ path: `${me}/p.jpg`, external: false }]);
  assert.deepEqual(articleImagePaths(`![](${store}/${me}/q.jpg)`, me), [{ path: `${me}/q.jpg`, external: true }]);
  for (const body of [`![](https://pisteur.com/p.gif)`, `![](${base}/autre/p.jpg)`, `![](${store}/autre/p.jpg)`, `![](https://media.s3.eu-central-003.backblazeb2.com/post-images/${me}/p.jpg)`, `<img src="https://pisteur.com/p.gif">`, `![](https://x.supabase.co/storage/v1/object/public/avatars/${me}/p.jpg)`]) {
    assert.ok("error" in (articleImagePaths(body, me) as object), body);
  }
  assert.ok("error" in (articleImagePaths(`![](${base}/${me}/p.jpg)\n`.repeat(21), me) as object));
});

test("l'affichage ne garde que le stockage du site", () => {
  assert.equal(isStoredArticleImage(`${base}/${me}/p.jpg`), true);
  assert.equal(isStoredArticleImage(`${store}/${me}/p.jpg`), true);
  // A former store is still shown, but a new article cannot use it.
  assert.equal(isStoredArticleImage(`https://pub-old.r2.dev/article-images/${me}/p.jpg`), true);
  assert.ok("error" in (articleImagePaths(`![](https://pub-old.r2.dev/article-images/${me}/p.jpg)`, me) as object));
  assert.equal(isStoredArticleImage(`${store}/../post-videos/p.mp4`), false);
  assert.equal(isStoredArticleImage("https://pisteur.com/p.gif"), false);
  assert.equal(isStoredArticleImage(`${base}/../avatars/p.jpg`), false);
});
