import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { pickVoice, sentences, textLanguage } =
  await loadSource("../src/speech.ts");

test("a text is cut where a reader breathes, not inside a number", () => {
  assert.deepEqual(
    sentences("Exercice 1 :\ncalculer 3.5 + 2.\n Justifier !  "),
    ["Exercice 1 :", "calculer 3.5 + 2.", "Justifier !"],
  );
  assert.deepEqual(sentences(" \n "), []);
});

test("the voice follows the language of the text", () => {
  assert.equal(
    textLanguage("Calculer la dérivée de la fonction et en déduire le signe."),
    "fr",
  );
  assert.equal(
    textLanguage("Compute the value and justify each step of the proof."),
    "en",
  );
  // Nothing tells: the language of the app.
  assert.equal(textLanguage("x = 2"), "en");
});

test("a voice that sends the text online is never picked", () => {
  const voice = (name, lang, localService) => ({ name, lang, localService });
  const online = voice("Google français", "fr-FR", false);
  const belgian = voice("Belge", "fr-BE", true);
  const french = voice("Amélie", "fr_FR", true);
  const english = voice("Samantha", "en-US", true);
  assert.equal(pickVoice([online, english], "fr"), undefined);
  assert.equal(pickVoice([online, belgian, english], "fr"), belgian);
  assert.equal(pickVoice([online, belgian, french], "fr"), french);
  assert.equal(pickVoice([french, english], "en"), english);
});
