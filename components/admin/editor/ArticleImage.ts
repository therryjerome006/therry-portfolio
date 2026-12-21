import { Node, mergeAttributes } from "@tiptap/core";

// A picture between two paragraphs. Only addresses accepted by `allowed` are kept, so text
// pasted from another site does not bring its images (and their tracking) along.
export const ArticleImage = Node.create<{ allowed: (src: string) => boolean }>({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addOptions() {
    return { allowed: () => true };
  },
  addAttributes() {
    return { src: { default: "" }, alt: { default: "" } };
  },
  parseHTML() {
    return [
      {
        tag: "img[src]",
        getAttrs: (element) => {
          const src = element.getAttribute("src") ?? "";
          return this.options.allowed(src) ? { src, alt: element.getAttribute("alt") ?? "" } : false;
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["img", mergeAttributes(HTMLAttributes, { loading: "lazy" })];
  },
});
