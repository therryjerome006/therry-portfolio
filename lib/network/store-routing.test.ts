import assert from "node:assert/strict";
import test from "node:test";
import { pickStore, type StoreSpace } from "./store-routing.ts";

const gb = 1_073_741_824;
const mb = 1_048_576;
const spaces = (r2: number | null, b2: number | null, supabase = 0.1 * gb): StoreSpace[] => [
  { id: "supabase", used: supabase, quota: gb, maxFile: 50 * mb },
  { id: "r2", used: r2, quota: 10 * gb, maxFile: 5 * gb },
  { id: "b2", used: b2, quota: 10 * gb, maxFile: 5 * gb },
];

test("les vidéos vont d'abord sur R2, les photos d'abord sur B2", () => {
  assert.equal(pickStore("video", 40 * mb, spaces(0, 0)), "r2");
  assert.equal(pickStore("image", 2 * mb, spaces(0, 0)), "b2");
});

test("un stockage presque plein passe la main au suivant", () => {
  assert.equal(pickStore("video", 40 * mb, spaces(9 * gb, 0)), "b2");
  assert.equal(pickStore("image", 2 * mb, spaces(0, 9 * gb)), "r2");
});

test("les publications ne vont jamais sur Supabase, même quand R2 et B2 sont pleins", () => {
  assert.equal(pickStore("image", 2 * mb, spaces(9 * gb, 9 * gb)), null);
  assert.equal(pickStore("video", 40 * mb, spaces(9.5 * gb, 9.5 * gb)), null);
  assert.equal(pickStore("video", 10 * mb, [{ id: "supabase", used: 0, quota: gb, maxFile: 50 * mb }]), null);
});

test("une vidéo de 60 Mo passe sur R2 ou B2", () => {
  assert.equal(pickStore("video", 60 * mb, spaces(0, 0)), "r2");
  assert.equal(pickStore("video", 60 * mb, spaces(9.5 * gb, 0)), "b2");
});

test("un stockage dont l'espace est inconnu n'est pas utilisé", () => {
  assert.equal(pickStore("video", 10 * mb, spaces(null, null)), null);
  assert.equal(pickStore("video", 10 * mb, spaces(null, 0)), "b2");
  assert.equal(pickStore("image", 1 * mb, spaces(0, null)), "r2");
});
