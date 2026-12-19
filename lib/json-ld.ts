// JSON-LD goes inside a <script> tag, where JSON.stringify alone lets a title such as
// "</script><script>…" close the tag. Escaping < > & and the two JS line separators
// (U+2028, U+2029) as \uXXXX keeps member-written text inert while the JSON stays valid.
const unsafe = new RegExp(`[<>&${String.fromCharCode(0x2028, 0x2029)}]`, "g");

function escapeChar(char: string) {
  return `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`;
}

export function jsonLdScript(value: unknown) {
  return JSON.stringify(value).replace(unsafe, escapeChar);
}
