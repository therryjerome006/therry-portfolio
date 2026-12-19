import assert from "node:assert/strict";
import test from "node:test";
import { contentLevel, isExplicit } from "./safety.ts";

test("un texte sur l'amour avec un baiser reste normal", () => {
  assert.equal(contentLevel("Leur premier baiser sous la pluie. Il lui donna un doux baiser."), "ok");
  assert.equal(contentLevel("Des baisers volés, l'amour qui grandit."), "ok");
});

test("le vocabulaire de la sexualité est sensible, pas refusé", () => {
  assert.equal(contentLevel("L'amour, ce n'est pas seulement le désir sexuel."), "sensitive");
  assert.equal(contentLevel("Éducation à la sexualité au lycée"), "sensitive");
  assert.equal(contentLevel("Le SEXE n'est pas un sujet tabou"), "sensitive");
  assert.equal(contentLevel("Ils voulaient baiser"), "sensitive");
});

test("la pornographie et la sollicitation sont refusées", () => {
  assert.equal(contentLevel("envoie des nudes"), "explicit");
  assert.equal(contentLevel("mon onlyfans en bio"), "explicit");
  assert.equal(contentLevel("plan cul ce soir"), "explicit");
  assert.equal(contentLevel("Une scène pornographique"), "explicit");
});

test("le refus l'emporte sur le sensible", () => {
  assert.equal(contentLevel("sexe et porno"), "explicit");
});

test("les mots ne sont pas reconnus à l'intérieur d'autres mots", () => {
  assert.equal(contentLevel("Le sextant du marin, unisexe"), "ok");
  assert.equal(contentLevel("Une baisse des prix"), "ok");
  assert.equal(contentLevel("Le Middlesex et Essex"), "ok");
});

test("les textes ordinaires passent", () => {
  assert.equal(contentLevel("Match de foot ce soir à Port-au-Prince !"), "ok");
  assert.equal(contentLevel(""), "ok");
});

test("noms et commentaires refusent les deux niveaux", () => {
  assert.equal(isExplicit("un premier baiser"), false);
  assert.equal(isExplicit("groupe sexy"), true);
  assert.equal(isExplicit("porno"), true);
});
