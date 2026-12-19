export const minPasswordLength = 10;
export const passwordHint = `Au moins ${minPasswordLength} caractères. Une phrase de plusieurs mots est facile à retenir et solide.`;

// Guessed first by attackers, in French and English. Checked without accents, digits or symbols
// at the ends, so "Motdepasse2026!" is caught too.
const common = new Set([
  "password", "motdepasse", "azerty", "azertyuiop", "qwerty", "qwertyuiop", "qwertzuiop", "jetaime", "doudou", "soleil",
  "bonjour", "loulou", "chouchou", "welcome", "bienvenue", "iloveyou", "administrateur", "administrator", "admin", "letmein",
  "football", "princesse", "tyspace", "monmotdepasse", "changeme", "abcdefghij", "azertyqwerty",
]);

const simplify = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Returns what is wrong with a new password, or "" when it is acceptable.
// Length matters more than symbols, so no symbol or capital is required.
export function passwordProblem(password: string, personal: string[] = []) {
  if (password.length < minPasswordLength) return `Le mot de passe doit contenir au moins ${minPasswordLength} caractères.`;
  // bcrypt, used by Supabase, reads 72 bytes at most.
  if (new TextEncoder().encode(password).length > 72) return "Le mot de passe est trop long (72 caractères au maximum).";
  const plain = simplify(password);
  if (new Set(plain).size < 5) return "Ce mot de passe répète trop les mêmes caractères.";
  if ("01234567890123456789".includes(plain) || "98765432109876543210".includes(plain)) return "Une suite de chiffres se devine trop facilement.";
  const core = plain.replace(/^[^a-z]+|[^a-z]+$/g, "").replace(/[^a-z0-9]/g, "");
  if (common.has(core)) return "Ce mot de passe est trop courant. Choisissez-en un autre.";
  for (const value of personal) {
    const word = simplify(value.split("@")[0] ?? "").trim();
    if (word.length >= 4 && plain.includes(word)) return "Le mot de passe ne doit pas contenir votre nom ni votre e-mail.";
  }
  return "";
}

export const leakedMessage = "Ce mot de passe figure dans une fuite de données connue. Choisissez-en un autre.";

// Asks Have I Been Pwned whether the password leaked. Only the first 5 characters of its
// SHA-1 leave the browser, shared by hundreds of passwords. An outage never blocks anyone.
export async function passwordLeaked(password: string, request: typeof fetch = fetch) {
  try {
    const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password));
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
    const response = await request(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" },
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return false;
    const rest = hash.slice(5);
    return (await response.text()).split(/\r?\n/).some((line) => {
      const [suffix, count] = line.split(":");
      return suffix === rest && Number(count) > 0;
    });
  } catch {
    return false;
  }
}
