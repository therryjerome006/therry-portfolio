import { alignments, fontKeys, sizeKeys } from "../../../lib/blog/typography.ts";

export type EditorMark = {
  type: string;
  attrs?: Record<string, string | null>;
};

export type EditorNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: EditorNode[];
  text?: string;
  marks?: EditorMark[];
};

function withMark(nodes: EditorNode[], mark: EditorMark): EditorNode[] {
  return nodes.map((node) => {
    if (node.type !== "text") return node;
    return { ...node, marks: [...(node.marks ?? []), mark] };
  });
}

const tagMarks: Record<string, string> = { strong: "bold", em: "italic", u: "underline", s: "strike" };

// Reads the few tags this file writes. Any other HTML stays as typed text.
function readTag(input: string, index: number): { nodes: EditorNode[]; end: number } | null {
  const open = /^<(?:(br)\s*\/?|(strong|em|u|s)|span((?: data-(?:font|size)="[a-z]+")+))>/.exec(input.slice(index));
  if (!open) return null;
  const start = index + open[0].length;
  if (open[1]) return { nodes: [{ type: "hardBreak" }], end: start };
  const name = open[2] ?? "span";
  const close = input.indexOf(`</${name}>`, start);
  if (close === -1) return null;
  const mark: EditorMark = { type: tagMarks[name] ?? "textFormat" };
  if (open[3]) {
    const font = /data-font="([a-z]+)"/.exec(open[3])?.[1] ?? "";
    const size = /data-size="([a-z]+)"/.exec(open[3])?.[1] ?? "";
    mark.attrs = { font: fontKeys.includes(font) ? font : null, size: sizeKeys.includes(size) ? size : null };
  }
  return { nodes: withMark(parseInline(input.slice(start, close)), mark), end: close + name.length + 3 };
}

function parseInline(input: string): EditorNode[] {
  const nodes: EditorNode[] = [];
  let buffer = "";
  const flush = () => {
    if (!buffer) return;
    nodes.push({ type: "text", text: buffer });
    buffer = "";
  };

  let index = 0;
  while (index < input.length) {
    if (input[index] === "\\" && /[!-/:-@[-`{-~]/.test(input[index + 1] ?? "")) {
      buffer += input[index + 1];
      index += 2;
      continue;
    }
    if (input[index] === "<") {
      const tag = readTag(input, index);
      if (tag) {
        flush();
        nodes.push(...tag.nodes);
        index = tag.end;
        continue;
      }
    }
    if (input.startsWith("**", index)) {
      const end = input.indexOf("**", index + 2);
      if (end !== -1) {
        flush();
        nodes.push(...withMark(parseInline(input.slice(index + 2, end)), { type: "bold" }));
        index = end + 2;
        continue;
      }
    }
    if (input.startsWith("++", index)) {
      const end = input.indexOf("++", index + 2);
      if (end !== -1) {
        flush();
        nodes.push(...withMark(parseInline(input.slice(index + 2, end)), { type: "underline" }));
        index = end + 2;
        continue;
      }
    }
    if (input[index] === "`") {
      const end = input.indexOf("`", index + 1);
      if (end !== -1) {
        flush();
        nodes.push({ type: "text", text: input.slice(index + 1, end), marks: [{ type: "code" }] });
        index = end + 1;
        continue;
      }
    }
    if (input[index] === "*" && input[index + 1] !== "*") {
      const end = input.indexOf("*", index + 1);
      if (end !== -1) {
        flush();
        nodes.push(...withMark(parseInline(input.slice(index + 1, end)), { type: "italic" }));
        index = end + 1;
        continue;
      }
    }
    if (input[index] === "[") {
      const labelEnd = input.indexOf("](", index + 1);
      const hrefEnd = labelEnd === -1 ? -1 : input.indexOf(")", labelEnd + 2);
      if (labelEnd !== -1 && hrefEnd !== -1) {
        flush();
        nodes.push(
          ...withMark(parseInline(input.slice(index + 1, labelEnd)), {
            type: "link",
            attrs: { href: input.slice(labelEnd + 2, hrefEnd) },
          }),
        );
        index = hrefEnd + 1;
        continue;
      }
    }
    buffer += input[index];
    index += 1;
  }
  flush();
  return nodes.filter((node) => node.text !== "");
}

function paragraph(text: string): EditorNode {
  const content = parseInline(text);
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

function setAlign(nodes: EditorNode[], align: string): EditorNode[] {
  return nodes.map((node) => {
    if (node.type === "paragraph" || node.type === "heading") return { ...node, attrs: { ...node.attrs, align } };
    return node.content ? { ...node, content: setAlign(node.content, align) } : node;
  });
}

// Reads one list: each item keeps the indented lines under it, so nested lists survive.
function readList(lines: string[], start: number, marker: RegExp): { items: EditorNode[]; end: number } {
  const items: EditorNode[] = [];
  let index = start;
  while (index < lines.length && marker.test(lines[index] ?? "")) {
    const width = marker.exec(lines[index] ?? "")?.[0].length ?? 2;
    const own = [(lines[index] ?? "").slice(width)];
    index += 1;
    while (index < lines.length) {
      const line = lines[index] ?? "";
      const next = line.trim() ? line : (lines[index + 1] ?? "");
      if (!/^ {2,}\S/.test(next)) break;
      own.push(line.replace(/^ {1,3}/, (spaces) => spaces.slice(Math.min(width, spaces.length))));
      index += 1;
    }
    const content = own[0]?.trim() || own.length > 1 ? proseBlocks(own.join("\n")) : [];
    if (content[0]?.type !== "paragraph") content.unshift({ type: "paragraph" });
    items.push({ type: "listItem", content });
  }
  return { items, end: index };
}

function proseBlocks(source: string): EditorNode[] {
  const lines = source.replace(/^\n+|\n+$/g, "").split("\n");
  const blocks: EditorNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      const level = Math.min(3, Math.max(2, heading[1].length));
      blocks.push({ type: "heading", attrs: { level }, content: parseInline(heading[2]) });
      index += 1;
      continue;
    }

    const aligned = /^<div align="(center|right|justify)">$/.exec(line.trim());
    const closing = aligned ? lines.findIndex((other, at) => at > index && other.trim() === "</div>") : -1;
    if (aligned && closing !== -1) {
      blocks.push(...setAlign(proseBlocks(lines.slice(index + 1, closing).join("\n")), aligned[1]));
      index = closing + 1;
      continue;
    }

    const image = /^!\[((?:\\.|[^\]\\])*)\]\(([^)\s]+)\)$/.exec(line.trim());
    if (image) {
      blocks.push({ type: "image", attrs: { src: image[2], alt: image[1].replace(/\\(.)/g, "$1") } });
      index += 1;
      continue;
    }

    if (/^-{3,}\s*$/.test(line)) {
      blocks.push({ type: "horizontalRule" });
      index += 1;
      continue;
    }

    if (/^>(\s|$)/.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && /^>(\s|$)/.test(lines[index] ?? "")) {
        quoted.push((lines[index] ?? "").replace(/^>\s?/, ""));
        index += 1;
      }
      const content = proseBlocks(quoted.join("\n"));
      blocks.push({ type: "blockquote", content: content.length ? content : [{ type: "paragraph" }] });
      continue;
    }

    const bullet = /^[-*]\s+/;
    const numbered = /^\d+\.\s+/;
    if (bullet.test(line) || numbered.test(line)) {
      const ordered = numbered.test(line);
      const list = readList(lines, index, ordered ? numbered : bullet);
      blocks.push({ type: ordered ? "orderedList" : "bulletList", content: list.items });
      index = list.end;
      continue;
    }

    const text = [line];
    index += 1;
    while (
      index < lines.length &&
      (lines[index] ?? "").trim() &&
      !/^(#{1,3}\s|>\s|[-*]\s|\d+\.\s|<div align=)/.test(lines[index] ?? "")
    ) {
      text.push(lines[index] ?? "");
      index += 1;
    }
    blocks.push(paragraph(text.join("\n").replace(/ {2,}\n/g, "<br>").replaceAll("\n", " ")));
  }

  return blocks;
}

export function markdownToDoc(markdown: string): EditorNode {
  const source = markdown.replace(/\r\n/g, "\n").trim();
  if (!source) return { type: "doc", content: [{ type: "paragraph" }] };

  const parts = source.split(/```([^\n`]*)\n([\s\S]*?)```/g);
  const content: EditorNode[] = [];
  for (let index = 0; index < parts.length; ) {
    if (index % 3 === 0) {
      content.push(...proseBlocks(parts[index] ?? ""));
      index += 1;
      continue;
    }
    const language = (parts[index] ?? "javascript").trim() || "javascript";
    const code = (parts[index + 1] ?? "").replace(/\n$/, "");
    content.push({ type: "vscode", attrs: { language, code } });
    index += 2;
  }

  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

// Characters the writer typed, as opposed to the marks added below.
function escapeText(text: string) {
  return text
    .replace(/[\\*`[\]~]|<(?=[a-z/!?])|&(?=#?\w+;)|\+(?=\+)|(?<=\+)\+/gi, "\\$&")
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\_");
}

// Keeps "- Bonjour" or "1. Paris" at the start of a paragraph from turning into a list.
function escapeLineStart(text: string) {
  return text
    .replace(/^\s+/, "")
    .replace(/^(#{1,6}(?=\s|$)|>|[-+](?=\s|$)|-(?=-)|=(?==)|\|)/, "\\$1")
    .replace(/^(\d+)([.)])(?=\s|$)/, "$1\\$2");
}

type Writer = { escape: boolean; tags: boolean };

const markOrder = ["link", "textFormat", "underline", "strike", "bold", "italic"];
const findMark = (node: EditorNode, type: string) => node.marks?.find((mark) => mark.type === type);
const isEmphasised = (node: EditorNode) => Boolean(findMark(node, "bold") || findMark(node, "italic"));

// ** and * only work in Markdown when they touch a letter and no other star. Tags cover
// the rest ("gras " with a trailing space, bold next to italic, «bold» in quotes).
function needsTags(nodes: EditorNode[]) {
  return nodes.some((node, index) => {
    if (!isEmphasised(node)) return false;
    if (findMark(node, "bold") && findMark(node, "italic")) return true;
    if (nodes[index + 1] && isEmphasised(nodes[index + 1])) return true;
    return !/^[\p{L}\p{N}]([^*]*[\p{L}\p{N}])?$/u.test(node.text ?? "") || Boolean(findMark(node, "code"));
  });
}

function wrapMark(mark: EditorMark, text: string, tags: boolean) {
  if (mark.type === "bold") return tags ? `<strong>${text}</strong>` : `**${text}**`;
  if (mark.type === "italic") return tags ? `<em>${text}</em>` : `*${text}*`;
  if (mark.type === "strike") return `<s>${text}</s>`;
  if (mark.type === "underline") return /[+<\n]/.test(text) ? `<u>${text}</u>` : `++${text}++`;
  if (mark.type === "link") {
    const href = String(mark.attrs?.href ?? "").replace(/[\s()<>]/g, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`);
    return href ? `[${text}](${href})` : text;
  }
  const font = mark.attrs?.font ? ` data-font="${mark.attrs.font}"` : "";
  const size = mark.attrs?.size ? ` data-size="${mark.attrs.size}"` : "";
  return font || size ? `<span${font}${size}>${text}</span>` : text;
}

function writeMarks(nodes: EditorNode[], depth: number, writer: Writer): string {
  const type = markOrder[depth];
  if (!type) {
    return nodes
      .map((node) => {
        if (node.type === "hardBreak") return "<br>";
        if (node.type !== "text") return "";
        const text = node.text ?? "";
        if (findMark(node, "code")) return writer.escape && text.includes("`") ? escapeText(text) : `\`${text.replaceAll("`", "\\`")}\``;
        return writer.escape ? escapeText(text) : text;
      })
      .join("");
  }
  let out = "";
  for (let index = 0; index < nodes.length; ) {
    const mark = findMark(nodes[index], type);
    const key = JSON.stringify(mark ?? null);
    let end = index + 1;
    while (end < nodes.length && JSON.stringify(findMark(nodes[end], type) ?? null) === key) end += 1;
    const text = writeMarks(nodes.slice(index, end), depth + 1, writer);
    out += mark ? wrapMark(mark, text, writer.tags) : text;
    index = end;
  }
  return out;
}

function inlineToMarkdown(nodes: EditorNode[] = [], escape: boolean): string {
  return writeMarks(nodes, 0, { escape, tags: needsTags(nodes) });
}

function listToMarkdown(node: EditorNode, escape: boolean) {
  return (node.content ?? [])
    .map((item, index) => {
      const marker = node.type === "orderedList" ? `${index + 1}. ` : "- ";
      const text = (item.content ?? []).reduce((out, child, at) => {
        if (at === 0) return blockToMarkdown(child, escape);
        const nested = child.type === "bulletList" || child.type === "orderedList";
        return `${out}${nested ? "\n" : "\n\n"}${blockToMarkdown(child, escape)}`;
      }, "");
      return marker + text.split("\n").map((line, at) => (at === 0 || !line ? line : " ".repeat(marker.length) + line)).join("\n");
    })
    .join("\n");
}

function blockToMarkdown(node: EditorNode, escape: boolean): string {
  if (node.type === "paragraph") {
    const text = inlineToMarkdown(node.content, escape);
    return escape ? escapeLineStart(text) : text;
  }
  if (node.type === "heading") {
    const level = Number(node.attrs?.level ?? 2);
    return `${"#".repeat(Math.min(3, Math.max(2, level)))} ${inlineToMarkdown(node.content, escape)}`;
  }
  if (node.type === "blockquote") {
    return (node.content ?? [])
      .map((child) => blockToMarkdown(child, escape))
      .join("\n\n")
      .split("\n")
      .map((line) => (line ? `> ${line}` : ">"))
      .join("\n");
  }
  if (node.type === "bulletList" || node.type === "orderedList") return listToMarkdown(node, escape);
  if (node.type === "horizontalRule") return "---";
  if (node.type === "image") {
    const src = String(node.attrs?.src ?? "").replace(/[\s()<>]/g, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`);
    const alt = String(node.attrs?.alt ?? "").replace(/[\\[\]]/g, "\\$&").replace(/\n/g, " ");
    return src ? `![${alt}](${src})` : "";
  }
  if (node.type === "vscode") {
    const language = String(node.attrs?.language ?? "javascript");
    const code = String(node.attrs?.code ?? "").replace(/\n$/, "");
    return `\`\`\`${language}\n${code}\n\`\`\``;
  }
  return "";
}

// A list or a quote takes the alignment of its first paragraph.
function alignOf(node: EditorNode): string {
  if (node.type === "paragraph" || node.type === "heading") {
    const align = String(node.attrs?.align ?? "");
    return (alignments as readonly string[]).includes(align) ? align : "";
  }
  return node.content?.[0] ? alignOf(node.content[0]) : "";
}

// With escape, characters typed by the writer are shown as typed (member articles). The
// blog editor leaves it off, because its posts may contain Markdown or HTML on purpose.
export function docToMarkdown(doc: EditorNode, { escape = false } = {}): string {
  const groups: { align: string; parts: string[] }[] = [];
  for (const node of doc.content ?? []) {
    const text = blockToMarkdown(node, escape);
    if (!text.trim()) continue;
    const align = alignOf(node);
    const last = groups.at(-1);
    if (last && last.align === align) last.parts.push(text);
    else groups.push({ align, parts: [text] });
  }
  return groups
    .map(({ align, parts }) => (align ? `<div align="${align}">\n\n${parts.join("\n\n")}\n\n</div>` : parts.join("\n\n")))
    .join("\n\n")
    .trim();
}
