// Fonts and sizes offered by the article editor. The CSS for each key is in app/globals.css.
export const fonts = [
  { key: "serif", label: "Instrument Serif", match: /instrument.serif/i },
  { key: "georgia", label: "Georgia", match: /georgia|garamond|cambria/i },
  { key: "times", label: "Times New Roman", match: /times/i },
  { key: "arial", label: "Arial", match: /arial|helvetica/i },
  { key: "verdana", label: "Verdana", match: /verdana|tahoma/i },
  { key: "trebuchet", label: "Trebuchet", match: /trebuchet/i },
  { key: "courier", label: "Courier", match: /courier|consolas|monospace/i },
] as const;

export const sizes = [
  { key: "small", label: "Petit" },
  { key: "large", label: "Grand" },
  { key: "xlarge", label: "Très grand" },
] as const;

export const alignments = ["center", "right", "justify"] as const;

export const fontKeys: string[] = fonts.map((font) => font.key);
export const sizeKeys: string[] = sizes.map((size) => size.key);

// Text pasted from Word carries its own font names: keep the ones the site offers.
export function fontFromCss(family: string) {
  return fonts.find((font) => font.match.test(family))?.key ?? null;
}
