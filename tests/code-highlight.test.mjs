import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { BACKGROUND, colorize, INKS, LANGUAGES } = await loadSource(
  "../src/codeHighlight.ts",
);

// Only what is coloured, as "kind:text".
const marks = (source, language) => {
  const pieces = colorize(source, language);
  assert.equal(pieces.map(({ text }) => text).join(""), source);
  return pieces.flatMap(({ text, kind }) => (kind ? [`${kind}:${text}`] : []));
};

test("Python", () => {
  assert.deepEqual(
    marks('def f(x):\n  # if "x"\n  return x**2 + 1.5', "python"),
    [
      "keyword:def",
      "call:f",
      'comment:# if "x"',
      "keyword:return",
      "number:2",
      "number:1.5",
    ],
  );
  assert.deepEqual(marks('s = """a\n# b""" + \'c\\\'d\'', "python"), [
    'string:"""a\n# b"""',
    "string:'c\\'d'",
  ]);
});

test("C, Java and JavaScript", () => {
  assert.deepEqual(marks("#include <stdio.h>\nint x = 0xFF; // 1", "c"), [
    "keyword:#include",
    "keyword:int",
    "number:0xFF",
    "comment:// 1",
  ]);
  assert.deepEqual(marks("/* a\nb */ public class A2 {}", "java"), [
    "comment:/* a\nb */",
    "keyword:public",
    "keyword:class",
  ]);
  assert.deepEqual(marks("const s = `a\n${b}`;", "javascript"), [
    "keyword:const",
    "string:`a\n${b}`",
  ]);
});

test("OCaml, SQL, shell, HTML and French pseudocode", () => {
  assert.deepEqual(marks("let rec f = (* 'a *) 'x'", "ocaml"), [
    "keyword:let",
    "keyword:rec",
    "comment:(* 'a *)",
    "string:'x'",
  ]);
  assert.deepEqual(marks("select * from t -- d'un\nWHERE n = 'x'", "sql"), [
    "keyword:select",
    "keyword:from",
    "comment:-- d'un",
    "keyword:WHERE",
    "string:'x'",
  ]);
  assert.deepEqual(marks('echo "$a" $# # fin', "shell"), [
    "keyword:echo",
    'string:"$a"',
    "comment:# fin",
  ]);
  assert.deepEqual(marks('<p class="a">l\'eau</p><!-- b -->', "html"), [
    "keyword:<p",
    'string:"a"',
    "keyword:>",
    "keyword:</p>",
    "comment:<!-- b -->",
  ]);
  assert.deepEqual(marks("Répéter\n  afficher(n)\njusqu'à n = 0", "pseudo"), [
    "keyword:Répéter",
    "keyword:afficher",
    "keyword:jusqu'à",
    "number:0",
  ]);
});

test("a string or a comment left open stops somewhere", () => {
  assert.deepEqual(marks('s = "abc\nif x:', "python"), [
    'string:"abc',
    "keyword:if",
  ]);
  assert.deepEqual(marks("/* abc", "c"), ["comment:/* abc"]);
});

test("plain text has no colour, and every colour can be read", () => {
  assert.deepEqual(marks("if 1 'a' # b", "text"), []);
  assert.ok(LANGUAGES.some(({ id }) => id === "text"));
  const light = (hex) =>
    [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
      const value = parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
      return (
        sum +
        weight *
          (value < 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
  for (const [kind, ink] of Object.entries(INKS))
    assert.ok(
      (light(BACKGROUND) + 0.05) / (light(ink) + 0.05) >= 4.5,
      `${kind} ${ink}`,
    );
});

test("a long source does not freeze the page", () => {
  const start = performance.now();
  colorize('"'.repeat(6000), "python");
  colorize("/*".repeat(3000), "c");
  colorize("a ".repeat(3000), "javascript");
  assert.ok(performance.now() - start < 500);
});
