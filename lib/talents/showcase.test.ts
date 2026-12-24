import assert from "node:assert/strict";
import test from "node:test";
import { experienceLine, linkLabel, normalizeLink, parseVisibility, rateLine, readDetails, visibilityFromForm } from "./showcase.ts";

test("normalizeLink keeps https links and adds the scheme", () => {
  assert.equal(normalizeLink("github.com/essai"), "https://github.com/essai");
  assert.equal(normalizeLink("https://WWW.Behance.net/essai"), "https://www.behance.net/essai");
  assert.equal(normalizeLink("https://exemple.ht/"), "https://exemple.ht");
});

test("normalizeLink refuses unsafe or odd links", () => {
  assert.equal(normalizeLink("http://exemple.ht"), "");
  assert.equal(normalizeLink("javascript:alert(1)"), "");
  assert.equal(normalizeLink("https://user:pass@exemple.ht"), "");
  assert.equal(normalizeLink("https://localhost/x"), "");
  assert.equal(normalizeLink("https://exemple.ht:8080/x"), "");
  assert.equal(normalizeLink(""), "");
});

test("linkLabel names well-known sites and falls back to the host", () => {
  assert.equal(linkLabel("https://github.com/essai"), "GitHub");
  assert.equal(linkLabel("https://www.linkedin.com/in/essai"), "LinkedIn");
  assert.equal(linkLabel("https://www.monsite.ht"), "monsite.ht");
});

test("parseVisibility keeps known values and never hides reviews", () => {
  const value = parseVisibility({ portfolio: "membres", reviews: "masque", skills: "masque", contact: "nimporte", inconnu: "public" });
  assert.equal(value.portfolio, "membres");
  assert.equal(value.skills, "masque");
  assert.equal(value.reviews, "public");
  assert.equal(value.contact, "membres");
  assert.equal("inconnu" in value, false);
});

test("visibilityFromForm reads one field per section", () => {
  const form: Record<string, string> = { "vis-rate": "masque", "vis-links": "membres" };
  const value = visibilityFromForm((name) => form[name] ?? "");
  assert.equal(value.rate, "masque");
  assert.equal(value.links, "membres");
  assert.equal(value.location, "public");
});

test("rateLine formats amounts and units", () => {
  assert.equal(rateLine(150000, "HTG", "heure"), "1 500 HTG de l'heure");
  assert.equal(rateLine(150000, "HTG", "heure", true), "1 500 HTG/h");
  assert.equal(rateLine(null, "USD", "jour"), "");
});

test("readDetails tolerates missing or wrong fields", () => {
  const details = readDetails({ location: "Jacmel", rate_cents: 2000, links: ["https://a.ht", 3], experience_years: "5" });
  assert.equal(details.location, "Jacmel");
  assert.equal(details.rateCents, 2000);
  assert.deepEqual(details.links, ["https://a.ht"]);
  assert.equal(details.experienceYears, null);
  assert.equal(readDetails(null).location, "");
});

test("experienceLine", () => {
  assert.equal(experienceLine(0), "Débute");
  assert.equal(experienceLine(1), "1 an d'expérience");
  assert.equal(experienceLine(7), "7 ans d'expérience");
  assert.equal(experienceLine(null), "");
});
