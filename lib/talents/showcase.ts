// Vitrine d'un talent : règles partagées par les formulaires, l'affichage et les tests.
// Les mêmes contrôles existent en base (supabase/talents-showcase.sql) ; ceux-ci évitent un aller-retour.

export const visibilitySections = [
  { key: "location", label: "Ville ou pays", canHide: true },
  { key: "rate", label: "Tarif indicatif", canHide: true },
  { key: "experience", label: "Années d'expérience", canHide: true },
  { key: "links", label: "Liens professionnels", canHide: true },
  { key: "contact", label: "Contact hors de TY Space", canHide: true },
  { key: "skills", label: "Compétences", canHide: true },
  { key: "portfolio", label: "Réalisations", canHide: true },
  { key: "reviews", label: "Avis après mission", canHide: false },
] as const;

export type VisibilitySection = (typeof visibilitySections)[number]["key"];
export type Audience = "public" | "membres" | "masque";
export type Visibility = Record<VisibilitySection, Audience>;

export const audienceLabels: Record<Audience, string> = {
  public: "Tout le monde",
  membres: "Membres connectés",
  masque: "Moi seulement",
};

export function defaultVisibility(): Visibility {
  return { location: "public", rate: "public", experience: "public", links: "public", contact: "membres", skills: "public", portfolio: "public", reviews: "public" };
}

export function parseVisibility(input: unknown): Visibility {
  const result = defaultVisibility();
  if (!input || typeof input !== "object") return result;
  for (const section of visibilitySections) {
    const value = (input as Record<string, unknown>)[section.key];
    if (value === "public" || value === "membres" || (value === "masque" && section.canHide)) result[section.key] = value;
  }
  return result;
}

export function visibilityFromForm(read: (name: string) => string): Visibility {
  const raw: Record<string, string> = {};
  for (const section of visibilitySections) raw[section.key] = read(`vis-${section.key}`);
  return parseVisibility(raw);
}

/** A professional link: https only, a real host, no spaces; the host is lower-cased. Returns "" when refused. */
export function normalizeLink(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return "";
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname)) return "";
  const result = `https://${url.hostname}${url.pathname === "/" && !url.search ? "" : url.pathname}${url.search}`;
  return result.length <= 200 && !/\s/.test(result) ? result : "";
}

const knownSites: [RegExp, string][] = [
  [/(^|\.)github\.com$/, "GitHub"],
  [/(^|\.)gitlab\.com$/, "GitLab"],
  [/(^|\.)behance\.net$/, "Behance"],
  [/(^|\.)dribbble\.com$/, "Dribbble"],
  [/(^|\.)linkedin\.com$/, "LinkedIn"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "YouTube"],
  [/(^|\.)vimeo\.com$/, "Vimeo"],
  [/(^|\.)figma\.com$/, "Figma"],
  [/(^|\.)medium\.com$/, "Medium"],
  [/(^|\.)soundcloud\.com$/, "SoundCloud"],
  [/(^|\.)artstation\.com$/, "ArtStation"],
];

export function linkLabel(link: string) {
  try {
    const host = new URL(link).hostname.replace(/^www\./, "");
    return knownSites.find(([pattern]) => pattern.test(host))?.[1] ?? host;
  } catch {
    return link;
  }
}

export function isEmail(value: string) {
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(value);
}

export const adultBands = ["18-22", "23+"];

export const responseLabels: Record<string, string> = {
  heures: "Répond en quelques heures",
  jour: "Répond dans la journée",
  semaine: "Répond dans la semaine",
};

export const rateUnits: Record<string, string> = { heure: "de l'heure", jour: "la journée", projet: "le projet" };
const shortUnits: Record<string, string> = { heure: "/h", jour: "/jour", projet: "/projet" };

export function groupedAmount(cents: number) {
  return String(Math.trunc(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function rateLine(cents: number | null | undefined, currency: string, unit: string, short = false) {
  if (cents == null || cents <= 0) return "";
  const amount = `${groupedAmount(cents)} ${currency}`;
  return short ? `${amount}${shortUnits[unit] ?? ""}` : `${amount} ${rateUnits[unit] ?? ""}`.trim();
}

export type ShowcaseDetails = {
  location: string;
  rateCents: number | null;
  rateCurrency: string;
  rateUnit: string;
  responseTime: string;
  experienceYears: number | null;
  links: string[];
  contactEmail: string;
  contactUrl: string;
};

export function emptyDetails(): ShowcaseDetails {
  return { location: "", rateCents: null, rateCurrency: "HTG", rateUnit: "heure", responseTime: "", experienceYears: null, links: [], contactEmail: "", contactUrl: "" };
}

/** Reads the jsonb returned by talent_public_details(). Anything missing stays empty. */
export function readDetails(input: unknown): ShowcaseDetails {
  const result = emptyDetails();
  if (!input || typeof input !== "object") return result;
  const row = input as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
  result.location = text(row.location);
  result.rateCents = number(row.rate_cents);
  result.rateCurrency = text(row.rate_currency) || "HTG";
  result.rateUnit = text(row.rate_unit) || "heure";
  result.responseTime = text(row.response_time);
  result.experienceYears = number(row.experience_years);
  result.links = Array.isArray(row.links) ? row.links.filter((item): item is string => typeof item === "string") : [];
  result.contactEmail = text(row.contact_email);
  result.contactUrl = text(row.contact_url);
  return result;
}

export function experienceLine(years: number | null) {
  if (years == null) return "";
  if (years === 0) return "Débute";
  return years === 1 ? "1 an d'expérience" : `${years} ans d'expérience`;
}
