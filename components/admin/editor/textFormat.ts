import { Extension, Mark, mergeAttributes } from "@tiptap/core";
import { alignments, fontFromCss, fontKeys, sizeKeys } from "@/lib/blog/typography";

const known = (keys: readonly string[], value: string | null) => (value && keys.includes(value) ? value : null);

// Font and size of a piece of text, stored as fixed names (see lib/blog/typography.ts).
export const TextFormat = Mark.create({
  name: "textFormat",
  addAttributes() {
    return {
      font: {
        default: null,
        parseHTML: (element) => known(fontKeys, element.getAttribute("data-font")) ?? fontFromCss(element.style.fontFamily),
        renderHTML: (attributes) => (attributes.font ? { "data-font": attributes.font } : {}),
      },
      size: {
        default: null,
        parseHTML: (element) => known(sizeKeys, element.getAttribute("data-size")),
        renderHTML: (attributes) => (attributes.size ? { "data-size": attributes.size } : {}),
      },
    };
  },
  parseHTML() {
    return [
      { tag: "span[data-font]" },
      { tag: "span[data-size]" },
      { tag: "span[style]", getAttrs: (element) => (fontFromCss(element.style.fontFamily) ? null : false) },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});

export const TextAlign = Extension.create({
  name: "textAlign",
  addGlobalAttributes() {
    return [
      {
        types: ["heading", "paragraph"],
        attributes: {
          align: {
            default: null,
            parseHTML: (element) => known(alignments, element.style.textAlign || element.getAttribute("align")),
            renderHTML: (attributes) => (attributes.align ? { style: `text-align: ${attributes.align}` } : {}),
          },
        },
      },
    ];
  },
});
