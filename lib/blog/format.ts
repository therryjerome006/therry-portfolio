import { defaultSchema, type Options } from "rehype-sanitize";
import { fontKeys, sizeKeys } from "./typography.ts";

// Formatting reaches the page as fixed names (data-font="georgia"), never as free CSS:
// a member can pick a font but cannot restyle or cover the page.
export const articleSchema: Options = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u"],
  attributes: {
    ...defaultSchema.attributes,
    span: [...(defaultSchema.attributes?.span ?? []), ["dataFont", ...fontKeys], ["dataSize", ...sizeKeys]],
  },
};

export function withUnderline(content: string) {
  return content
    .split(/(```[\s\S]*?```)/g)
    .map((part, index) => (index % 2 === 1 ? part : part.replace(/\+\+([^\n+]+)\+\+/g, "<u>$1</u>")))
    .join("");
}
