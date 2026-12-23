// The words of an article without its formatting marks: for excerpts, reading time and
// the content filter. Inline marks disappear without leaving a space, so a word that is
// half bold stays one word.
export function plainText(markdown: string) {
  return markdown
    .replace(/\r\n/g, "\n")
    .replace(/^[ \t]*```.*$/gm, "")
    .replace(/^[ \t]*(?:(?:#{1,6}|>|[-*+]|\d+\.)[ \t]+)+/gm, "")
    .replace(/^[ \t]*-{3,}[ \t]*$/gm, "")
    .replace(/!\[((?:\\.|[^\]\\])*)\]\([^)\s]*\)/g, (_match, alt: string) => alt.replace(/\\(.)/g, "$1"))
    .replace(
      /\\([!-/:-@[-`{-~])|<br\s*\/?>|<\/?[a-z][^>]*>|!?\[(?=[^\]]*\]\()|\]\([^)\s]*\)|\*+|\+\+|~~|`/gi,
      (match, escaped: string | undefined) => escaped ?? (/^<br/i.test(match) ? "\n" : ""),
    )
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function excerptOf(markdown: string, length = 180) {
  const plain = plainText(markdown).replace(/\s+/g, " ");
  return plain.length > length ? `${plain.slice(0, length - 3).trim()}…` : plain;
}
