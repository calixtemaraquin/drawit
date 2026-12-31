import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { detectExercises, exerciseLine, inkBounds } = await loadSource(
  "../src/exerciseDetection.ts",
);
const { exerciseName } = await loadSource("../src/exerciseHeading.ts");

const line = (text, y, options = {}) => ({
  text,
  x: 50,
  y,
  width: 300,
  height: 10,
  font: "body",
  family: "serif",
  ...options,
});
const page = (...lines) => ({ width: 600, height: 800, lines });
const footer = (number) =>
  line(`Architecture | CC blanc ${number}`, 770, { font: "small", height: 8 });
const body = (y) =>
  line("Calculer la valeur décimale et justifier le résultat obtenu.", y);
const summary = (exercises) =>
  exercises.map(({ title, level, parts }) => ({
    title,
    level,
    parts: parts.map(({ pageNumber, region }) => [
      pageNumber,
      Math.round(region.y * 800),
      Math.round((region.y + region.height) * 800),
    ]),
  }));

test("finds problems, their numbered exercises and continuations across pages", () => {
  const big = { height: 13, font: "bold" };
  const pages = [
    page(
      line("CC blanc - Sujet", 40, { height: 21, font: "bold" }),
      line("Problème 1 - Codage des données / 13 points", 100, big),
      body(120),
      line("1. Conversions entre bases / 2 points", 200, big),
      body(220),
      line("2. Entiers signés / 1 point", 400, big),
      body(420),
      body(700),
      footer(1),
    ),
    page(
      line("Problème 1 - Suite", 40, big),
      line("3. Multiplication / 2 points", 70, big),
      body(90),
      line("Problème 2 - CPU et assembleur", 500, big),
      line("4. Traduction C vers RISC-V", 530, big),
      body(560),
      footer(2),
    ),
  ];
  assert.deepEqual(summary(detectExercises(pages)), [
    {
      title: "Problème 1 - Codage des données / 13 points",
      level: 0,
      parts: [
        [1, 94, 754],
        [2, 0, 493],
      ],
    },
    {
      title: "1. Conversions entre bases / 2 points",
      level: 1,
      parts: [[1, 194, 394]],
    },
    { title: "2. Entiers signés / 1 point", level: 1, parts: [[1, 394, 754]] },
    { title: "3. Multiplication / 2 points", level: 1, parts: [[2, 64, 493]] },
    {
      title: "Problème 2 - CPU et assembleur",
      level: 0,
      parts: [[2, 493, 754]],
    },
    { title: "4. Traduction C vers RISC-V", level: 1, parts: [[2, 524, 754]] },
  ]);
  // The words of the statement, found again by the search of the books.
  assert.equal(
    detectExercises(pages)[5].text,
    "4. Traduction C vers RISC-V Calculer la valeur décimale et justifier le résultat obtenu.",
  );
});

test("numbered code listings are not headings when real headings are larger", () => {
  const heading = { height: 14, font: "title" };
  const code = { font: "mono", family: "monospace", x: 70 };
  const pages = [
    page(
      line("1 Chargement", 100, heading),
      body(120),
      line("2 Branchements et boucles", 300, heading),
      line("1. if(x>0) {", 330, code),
      line("2. while(x>0) {", 360, code),
      line("3. do {", 390, code),
      line("4. for(i=0;i<10;i++) {", 420, code),
      body(450),
      line("3 Appels système", 600, heading),
      body(620),
    ),
  ];
  assert.deepEqual(
    detectExercises(pages).map((exercise) => exercise.title),
    ["1 Chargement", "2 Branchements et boucles", "3 Appels système"],
  );
});

test("bold headings of body size are found when their number is a separate line", () => {
  const marker = (number, y) => line(`${number}.`, y, { width: 12 });
  const title = (text, y) => line(text, y, { x: 90, font: "bold" });
  const pages = [
    page(
      body(60),
      marker(1, 200),
      title("Spécification d'une sorte Etape (1,5 points)", 200),
      body(215),
      marker(2, 500),
      title("Spécification d'une sorte Trajet (8,5 points)", 500),
      body(515),
    ),
  ];
  assert.deepEqual(summary(detectExercises(pages)), [
    {
      title: "1. Spécification d'une sorte Etape (1,5 points)",
      level: 0,
      parts: [[1, 195, 495]],
    },
    {
      title: "2. Spécification d'une sorte Trajet (8,5 points)",
      level: 0,
      parts: [[1, 495, 800]],
    },
  ]);
});

test("questions with the same number in different parts stay separate", () => {
  const pages = [
    page(
      line("Partie A", 50),
      line("Question 1", 100),
      body(120),
      line("Question 2", 200),
      body(220),
      line("Partie B", 400),
      line("Question 1", 450),
      body(470),
    ),
  ];
  assert.deepEqual(
    detectExercises(pages).map(({ title, level }) => [title, level]),
    [
      ["Partie A", 0],
      ["Question 1", 1],
      ["Question 2", 1],
      ["Partie B", 0],
      ["Question 1", 1],
    ],
  );
});

test("documents without headings and words that start like keywords give nothing", () => {
  assert.deepEqual(
    detectExercises([
      page(
        line("Expliquer le rôle du compteur ordinal.", 100),
        line("2 × 2102 ? Indiquer les étapes du calcul.", 140, {
          height: 13,
        }),
        body(160),
      ),
    ]),
    [],
  );
  assert.deepEqual(detectExercises([page()]), []);
});

test("a plain list 1, 2, 3 is found when nothing looks like a heading", () => {
  const pages = [
    page(
      line("Homework 3", 60),
      line("1. Solve the equation and check the result.", 100),
      body(115),
      line("2) 3x + 2 = 8", 200, { x: 52 }),
      // Its own list is further right, and a listing is not a list.
      line("1. a first hint", 220, { x: 90 }),
      line("2. a second hint", 235, { x: 90 }),
      line("3. a third hint", 250, { x: 90 }),
      line("3. return x", 270, { family: "monospace", font: "mono" }),
      line("3.", 300, { width: 8 }),
      body(330),
    ),
    page(line("4. Sketch the curve.", 100), body(115)),
  ];
  assert.deepEqual(summary(detectExercises(pages)), [
    {
      title: "1. Solve the equation and check the result.",
      level: 0,
      parts: [[1, 95, 195]],
    },
    { title: "2) 3x + 2 = 8", level: 0, parts: [[1, 195, 295]] },
    {
      title: "3.",
      level: 0,
      parts: [[1, 295, 800]],
    },
    { title: "4. Sketch the curve.", level: 0, parts: [[2, 95, 800]] },
  ]);
});

test("a list that starts at the top of each page is not a running header", () => {
  const footer = (number) => line(`${number}.`, 780, { width: 8 });
  assert.deepEqual(
    detectExercises([
      page(line("1. Solve:", 40), body(60), footer(1)),
      page(line("2. Solve:", 40), body(60), footer(2)),
      page(line("3. Solve:", 40), body(60), footer(3)),
    ]).map(({ title, parts }) => [title, parts.map((part) => part.pageNumber)]),
    [
      ["1. Solve:", [1]],
      ["2. Solve:", [2]],
      ["3. Solve:", [3]],
    ],
  );
});

test("a plain list takes over when only some of its lines stand out", () => {
  // A formula in its own font makes a line look like a heading.
  const formula = { font: "math" };
  assert.deepEqual(
    detectExercises([
      page(
        line("1. Compute the limit of the sequence.", 100),
        line("2. f(x) = x + 1", 200, formula),
        line("3. g(x) = x + 2", 300, formula),
        line("4. Compare both functions.", 400),
        body(500),
      ),
    ]).length,
    4,
  );
});

test("a short list, decimals and a list under real headings stay content", () => {
  const list = (y) => [1, 2, 3].map((n) => line(`${n}. Prove it.`, y + n * 20));
  assert.deepEqual(
    detectExercises([
      page(
        line("1. First remark", 100),
        line("2. Second remark", 120),
        line("1.5 m of rope", 200),
        line("2.5 m of rope", 220),
        line("3.5 m of rope", 240),
      ),
    ]),
    [],
  );
  assert.deepEqual(
    detectExercises([
      page(
        line("Exercise 1", 100),
        ...list(110),
        line("Exercise 2", 300),
        ...list(310),
      ),
    ]).map(({ title }) => title),
    ["Exercise 1", "Exercise 2"],
  );
});

test("a line takes the font that covers most of its characters", () => {
  const run = (text, font, fontFamily = "sans-serif") => ({
    run: { text, font, fontFamily },
  });
  assert.deepEqual(
    exerciseLine({
      text: "1. Spécification",
      x: 1,
      y: 2,
      width: 3,
      height: 4,
      angle: 0,
      runs: [run("1. ", "regular"), run("Spécification", "bold")],
    }),
    {
      text: "1. Spécification",
      x: 1,
      y: 2,
      width: 3,
      height: 4,
      angle: 0,
      font: "bold",
      family: "sans-serif",
    },
  );
});

test("ink bounds ignore white and transparent pixels", () => {
  const width = 6;
  const height = 5;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const paint = (x, y, value, alpha = 255) =>
    data.set([value, value, value, alpha], (y * width + x) * 4);
  paint(1, 1, 250);
  paint(4, 4, 0, 0);
  assert.equal(inkBounds(data, width, height), null);
  paint(2, 1, 20);
  paint(4, 3, 120);
  assert.deepEqual(inkBounds(data, width, height), {
    left: 2,
    top: 1,
    width: 3,
    height: 3,
  });
});

test("sheet names drop the points and stay short", () => {
  assert.equal(
    exerciseName("1. Conversions entre bases / 2 points"),
    "1. Conversions entre bases",
  );
  assert.equal(
    exerciseName("2. Spécification d’une sorte Journal (8,5 points)"),
    "2. Spécification d’une sorte Journal",
  );
  assert.equal(exerciseName("Exercice 3 – 4 pts"), "Exercice 3");
  assert.equal(exerciseName("Exercice 4"), "Exercice 4");
  assert.equal(
    exerciseName(
      "6 Parcours d’un tableau d’entiers et de chaînes de caractères",
    ),
    "6 Parcours d’un tableau d’entiers et de…",
  );
});

test("a footer that names the course and the page stays out of the exercises", () => {
  const kept = (first, second) =>
    detectExercises(
      [first, second].map((text, index) =>
        page(
          line(`Exercice ${index + 1}`, 130, { height: 14, font: "bold" }),
          body(160),
          line(text, 770, { height: 8 }),
        ),
      ),
    ).map((exercise) => exercise.text.includes("|"));
  for (const footers of [
    ["Course 1 | Page 1", "Course 1 | Page 2"],
    ["TD 4 | 1/2", "TD 4 | 2/2"],
    ["Groupe A | 1", "Groupe A | 2"],
    ["Page 1 | TD 4", "Page 2 | TD 4"],
    ["p. 1 | Maths 3", "p. 2 | Maths 3"],
  ])
    assert.deepEqual(kept(...footers), [false, false], footers[0]);
  // The captions of two figures are part of their exercises.
  assert.deepEqual(kept("Figure 1 | f", "Figure 2 | f"), [true, true]);
});

test("exercises that start at the top of each page are not running headers", () => {
  const top = (text) => line(text, 40, { height: 14, font: "bold" });
  const pages = [
    page(top("Exercice 1"), body(80), body(400), top("Course 1 | Page 1")),
    page(top("Exercice 2"), body(80), body(400)),
    page(top("Exercice 3"), body(80)),
  ];
  assert.deepEqual(
    detectExercises(pages).map(({ title, parts }) => [
      title,
      parts.map((part) => part.pageNumber),
    ]),
    [
      ["Exercice 1", [1]],
      ["Exercice 2", [2]],
      ["Exercice 3", [3]],
    ],
  );
});
