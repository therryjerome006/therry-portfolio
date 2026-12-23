import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { docToMarkdown, markdownToDoc, type EditorMark, type EditorNode } from "../../components/admin/editor/markdown.ts";
import { contentLevel } from "../network/safety.ts";
import { articleSchema, withUnderline } from "./format.ts";
import { excerptOf, plainText } from "./plain.ts";

// The same pipeline as components/blog/ArticleContent.tsx.
const render = (content: string) =>
  renderToStaticMarkup(
    createElement(ReactMarkdown, { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeRaw, [rehypeSanitize, articleSchema]] }, withUnderline(content)),
  );
const text = (value: string, ...marks: (string | EditorMark)[]): EditorNode => ({
  type: "text",
  text: value,
  ...(marks.length ? { marks: marks.map((mark) => (typeof mark === "string" ? { type: mark } : mark)) } : {}),
});
const p = (...content: EditorNode[]): EditorNode => ({ type: "paragraph", content });
const aligned = (align: string, node: EditorNode): EditorNode => ({ ...node, attrs: { ...node.attrs, align } });
const doc = (...content: EditorNode[]): EditorNode => ({ type: "doc", content });
const write = (...content: EditorNode[]) => docToMarkdown(doc(...content), { escape: true });
const format = (font: string | null, size: string | null = null): EditorMark => ({ type: "textFormat", attrs: { font, size } });

test("gras et italique simples restent en Markdown", () => {
  assert.equal(write(p(text("un "), text("mot", "bold"), text(" et "), text("deux", "italic"))), "un **mot** et *deux*");
});

test("le gras s'affiche même avec une espace, une ponctuation ou un voisin en italique", () => {
  const cases: [EditorNode, string][] = [
    [p(text("gras ", "bold"), text("suite")), "<p><strong>gras </strong>suite</p>"],
    [p(text("mot"), text("«x»", "bold"), text("mot")), "<p>mot<strong>«x»</strong>mot</p>"],
    [p(text("a", "italic"), text("b", "bold")), "<p><em>a</em><strong>b</strong></p>"],
    [p(text("a", "bold"), text("b", "bold", "italic")), "<p><strong>a<em>b</em></strong></p>"],
    [p(text("a", "underline"), text("b", "underline", "bold")), "<p><u>a<strong>b</strong></u></p>"],
    [p(text("barré", "strike")), "<p><s>barré</s></p>"],
  ];
  for (const [node, html] of cases) assert.equal(render(write(node)), html);
});

test("police, taille et alignement arrivent sur la page", () => {
  const html = render(write(aligned("justify", p(text("Bonjour", format("georgia", "large")))), aligned("center", { type: "heading", attrs: { level: 2 }, content: [text("Titre")] })));
  assert.match(html, /<div align="justify">\s*<p><span data-font="georgia" data-size="large">Bonjour<\/span><\/p>\s*<\/div>/);
  assert.match(html, /<div align="center">\s*<h2>Titre<\/h2>\s*<\/div>/);
});

test("les caractères tapés par l'auteur s'affichent tels quels", () => {
  const typed = ["2 * 3 * 4", "**pas gras**", "C++ et C++", "<b>balise</b>", "je t'aime <3", "a_b et _c_", "- Bonjour, dit-il", "1. Paris", "# dièse", "> cité", "[x](y)", "C:\\dossier", "&amp;", "~~x~~", "`code`", "---", "==="];
  for (const value of typed) {
    const markdown = write(p(text(value)));
    const decoded = render(markdown).replace(/^<p>|<\/p>$/g, "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
    assert.equal(decoded, value, markdown);
    assert.deepEqual(markdownToDoc(markdown), doc(p(text(value))), markdown);
  }
});

test("un document complet revient identique dans l'éditeur", () => {
  const source = doc(
    aligned("center", { type: "heading", attrs: { level: 2 }, content: [text("Titre")] }),
    aligned("justify", p(text("Un "), text("gras ", "bold"), text("puis "), text("police", format("times")), { type: "hardBreak" }, text("ligne"))),
    aligned("justify", p(text("Deux"))),
    { type: "bulletList", content: [
      { type: "listItem", content: [p(text("a")), { type: "orderedList", content: [{ type: "listItem", content: [p(text("a1"))] }, { type: "listItem", content: [p(text("a2"))] }] }] },
      { type: "listItem", content: [p(text("b")), p(text("suite de b"))] },
    ] },
    { type: "blockquote", content: [p(text("un")), p(text("deux"))] },
    { type: "horizontalRule" },
    { type: "vscode", attrs: { language: "python", code: "print('a * b')\n# fin" } },
  );
  assert.deepEqual(markdownToDoc(docToMarkdown(source, { escape: true })), source);
});

test("les listes imbriquées restent imbriquées sur la page", () => {
  const html = render("- a\n  1. a1\n- b").replace(/\n/g, "");
  assert.equal(html, "<ul><li>a<ol><li>a1</li></ol></li><li>b</li></ul>");
});

test("les articles du blog déjà écrits ne changent pas", () => {
  const post = "Intro avec **gras**, *italique*, ++souligné++ et [lien](https://exemple.com).\n\n## Titre\n\n- un\n- deux\n\n1. un\n2. deux\n\n> cité\n\n```ts\nconst a = 1;\n```\n\n<img src=\"/a.png\">";
  assert.equal(docToMarkdown(markdownToDoc(post)), post);
});

test("le HTML dangereux ou le style libre est retiré", () => {
  const html = render('<span style="position:fixed" data-font="pirate" onclick="x()">a</span><script>alert(1)</script>\n\n<div align="center" style="color:red" class="fixed">\n\nb\n\n</div>\n\n[c](javascript:alert(1))');
  assert.doesNotMatch(html, /style|pirate|onclick|script|class/);
});

test("extraits et filtre lisent le texte, pas la mise en forme", () => {
  const markdown = write(aligned("justify", p(text("Leur premier "), text("baiser", "bold"), text(" <3 "), text("doux", format("georgia")))));
  assert.equal(plainText(markdown), "Leur premier baiser <3 doux");
  assert.equal(contentLevel(plainText(markdown)), "ok");
  assert.equal(contentLevel(plainText(write(p(text("por"), text("no", "bold"))))), "explicit");
  assert.equal(excerptOf("## Titre\n\n- un [lien](https://a.b)\n- **deux**"), "Titre un lien deux");
});

test("une image de l'article revient identique et s'affiche", () => {
  const image: EditorNode = { type: "image", attrs: { src: "https://x.supabase.co/storage/v1/object/public/article-images/u/a b.jpg", alt: "Une [photo]" } };
  const markdown = write(p(text("avant")), image, p(text("après")));
  assert.match(markdown, /\n\n!\[Une \\\[photo\\\]\]\(https:\/\/x\.supabase\.co\/\S+a%20b\.jpg\)\n\n/);
  assert.deepEqual(markdownToDoc(markdown), doc(p(text("avant")), { type: "image", attrs: { ...image.attrs, src: String(image.attrs?.src).replace(" ", "%20") } }, p(text("après"))));
  assert.match(render(markdown), /<img src="https:\/\/x\.supabase\.co\/[^"]+" alt="Une \[photo\]"/);
  assert.equal(plainText(markdown), "avant\n\nUne [photo]\n\naprès");
});
