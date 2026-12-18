// Keep these lists aligned with public.content_level in supabase/content-levels.sql.
//
// explicit  : pornography and sexual solicitation. Always refused.
// sensitive : words about sexuality or the body that also appear in ordinary writing
//             (a love story, a health lesson). Published for adults only, behind a
//             warning; a 12-17 year old's text goes to admin review instead.
// ok        : everything else.
export type ContentLevel = "ok" | "sensitive" | "explicit";

const explicitWords =
  /(^|[^a-z0-9])(pornographie|pornographique|porno|porn|onlyfans|nudes|sextape|sex tape|xxx|plan cul|fellation|sperme|ejaculation|ejaculer|masturbation|masturber|niquer|nique|niques)([^a-z0-9]|$)/;

const sensitiveWords =
  /(^|[^a-z0-9])(sexe|sexes|sexuel|sexuelle|sexuels|sexuelles|sexualite|sexy|erotique|erotisme|penis|vagin|vulve|orgasme|baiser|baise|baises|chatte|chattes|couille|couilles|nude|seins nus|toute nue|tout nu)([^a-z0-9]|$)/;

// "un baiser", "le premier baiser", "des baisers" mean a kiss, not the verb.
const kiss = /(^|[^a-z0-9])(un|le|ce|mon|ton|son|du|des|les|ces|mes|tes|ses|nos|vos|leur|leurs|premier|premiers|doux|tendre|tendres|gros|petit|petits)\s+baisers?(?=[^a-z0-9]|$)/g;

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("œ", "oe")
    .replaceAll("æ", "ae")
    .replace(kiss, "$1$2");
}

export function contentLevel(value: string): ContentLevel {
  const text = normalize(value);
  if (explicitWords.test(text)) return "explicit";
  if (sensitiveWords.test(text)) return "sensitive";
  return "ok";
}

// Names, comments and school notes are seen by everyone, so they refuse both levels.
export function isExplicit(value: string) {
  return contentLevel(value) !== "ok";
}

export const explicitMessage = "Les contenus pour adultes et les messages trop explicites ne sont pas autorisés.";
export const refusedMessage = "Ce texte contient des termes pornographiques ou une sollicitation sexuelle. Il ne peut pas être publié.";
