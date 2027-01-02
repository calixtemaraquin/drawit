// Takes the pictures of the presentation page in Drawit itself, and builds the
// books it opens: npm run captures
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const WORDS = {
  fr: {
    file: "TD 4.pdf",
    book: "📐 Révisions, TD 4",
    exercises: [
      {
        title: "Exercice 1 (4 points)",
        lines: [
          "Soit f la fonction définie par f(x) = x² - 2x - 3.",
          "a)  Résoudre f(x) = 0.",
          "b)  Déterminer le minimum de f.",
          "c)  Tracer la courbe de f sur [-2, 4].",
        ],
      },
      {
        title: "Exercice 2 (5 points)",
        lines: [
          "On cherche par dichotomie la solution de x² = 2 sur [1, 2].",
          "a)  Écrire une fonction Python qui l'encadre à eps près.",
          "b)  Donner les trois premiers encadrements.",
        ],
      },
      {
        title: "Exercice 3 (3 points)",
        lines: [
          "Un cône a un rayon de 3 cm et une hauteur de 4 cm.",
          "a)  Calculer la longueur de sa génératrice.",
          "b)  Calculer son volume.",
        ],
      },
    ],
    construction: "Cercle circonscrit",
    circle:
      "À vous : tracez le cercle qui passe par A, B et C.\nLe compas est dans le menu +.",
    roots: "x = 3 \\text{ ou } x = -1",
    volume: "37{,}7 \\text{ cm}^3",
    code: `def dichotomie(a, b, eps):
    while b - a > eps:
        m = (a + b) / 2
        if m * m < 2:
            a = m
        else:
            b = m
    return a, b`,
    steps: [
      ["Étape", "a", "b"],
      ["1", "1", "1,5"],
      ["2", "1,25", "1,5"],
      ["3", "1,375", "1,5"],
    ],
  },
  en: {
    file: "Problem set 4.pdf",
    book: "📐 Revision, set 4",
    exercises: [
      {
        title: "Exercise 1 (4 points)",
        lines: [
          "Let f be the function defined by f(x) = x² - 2x - 3.",
          "a)  Solve f(x) = 0.",
          "b)  Find the minimum of f.",
          "c)  Sketch the curve of f on [-2, 4].",
        ],
      },
      {
        title: "Exercise 2 (5 points)",
        lines: [
          "We look for the solution of x² = 2 on [1, 2] by bisection.",
          "a)  Write a Python function that brackets it to within eps.",
          "b)  Give the first three intervals.",
        ],
      },
      {
        title: "Exercise 3 (3 points)",
        lines: [
          "A cone has a radius of 3 cm and a height of 4 cm.",
          "a)  Find its slant height.",
          "b)  Find its volume.",
        ],
      },
    ],
    construction: "Circumscribed circle",
    circle:
      "Your turn: draw the circle through A, B and C.\nThe compass is in the + menu.",
    roots: "x = 3 \\text{ or } x = -1",
    volume: "37.7 \\text{ cm}^3",
    code: `def bisect(a, b, eps):
    while b - a > eps:
        m = (a + b) / 2
        if m * m < 2:
            a = m
        else:
            b = m
    return a, b`,
    steps: [
      ["Step", "a", "b"],
      ["1", "1", "1.5"],
      ["2", "1.25", "1.5"],
      ["3", "1.375", "1.5"],
    ],
  },
};
const SIZES = {
  desk: { layout: "beside", viewport: { width: 880, height: 640 } },
  phone: { layout: "below", viewport: { width: 390, height: 640 } },
};

const folder = new URL("../site/captures/", import.meta.url);
const examples = new URL("../public/examples/", import.meta.url);
await mkdir(folder, { recursive: true });
await mkdir(examples, { recursive: true });
const server = await createServer({ server: { port: 5219 }, logLevel: "warn" });
await server.listen();
// So that Vite prepares the libraries once, before the pages ask for them.
await server.warmupRequest("/site/examples.mjs");
// The same identifiers at each run, so that a book only changes with its content.
function stable(book) {
  const seen = new Map();
  return book.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (id) => {
    if (!seen.has(id))
      seen.set(
        id,
        `00000000-0000-4000-8000-${String(seen.size + 1).padStart(12, "0")}`,
      );
    return seen.get(id);
  });
}
const browser = await chromium.launch({
  executablePath: process.env.DRAWIT_CHROMIUM_EXECUTABLE,
});

// Playwright only writes PNG; the browser turns it into a lighter WebP.
async function save(page, name, png) {
  const webp = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.86).split(",")[1];
  }, png.toString("base64"));
  const bytes = Buffer.from(webp, "base64");
  await writeFile(new URL(`${name}.webp`, folder), bytes);
  console.log(`${name}.webp: ${Math.round(bytes.length / 1000)} kB`);
}

try {
  const takes = Object.entries(WORDS).flatMap(([language, words]) =>
    Object.entries(SIZES).map(([size, { layout, viewport }]) => ({
      language,
      words,
      size,
      layout,
      viewport,
    })),
  );
  await Promise.all(
    takes.map(async ({ language, words, size, layout, viewport }) => {
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 2,
        locale: language === "fr" ? "fr-FR" : "en-US",
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await page.goto("http://localhost:5219/");
      const book = await page.evaluate(
        async ([words, layout]) =>
          (await import("/site/book.mjs")).presentationBook(words, layout),
        [words, layout],
      );
      await page.getByTestId("import-file").setInputFiles({
        name: "book.drawit.json",
        mimeType: "application/json",
        buffer: Buffer.from(book),
      });
      await page.locator("canvas.upper-canvas").waitFor();
      // The message that says the book was added.
      await page.locator(".toast").waitFor({ state: "visible" });
      await page.locator(".toast").waitFor({ state: "detached" });
      const sheets = words.exercises.map(({ title }) => title);
      // On a desk only: a phone has no room for the compass and the sheet.
      if (size === "desk") sheets.push(words.construction);
      for (const [index, name] of sheets.entries()) {
        if (index) await page.keyboard.press("Alt+ArrowDown");
        await page
          .locator("button.sheet-title")
          .filter({ hasText: name.split(" (")[0] })
          .waitFor();
        // A phone keeps the view it opens with, already the right one.
        if (size === "desk") {
          await page.keyboard.press("0");
          if (name !== words.construction) {
            // Closer to the top left, where the work is.
            await page.mouse.move(50, 90);
            await page.keyboard.down("Control");
            await page.mouse.wheel(0, -100);
            await page.mouse.wheel(0, -100);
            await page.keyboard.up("Control");
          }
        }
        if (name === words.construction) {
          await page.keyboard.press("Control+k");
          await page.keyboard.type(language === "fr" ? "Compas" : "Compass");
          await page.keyboard.press("Enter");
          await page
            .getByRole("toolbar", { name: /^Compas/ })
            .getByRole("button", { name: /^(Draw|Tracer)$/ })
            .click();
        }
        await page.mouse.move(0, 0);
        await page.waitForTimeout(700);
        await save(
          page,
          `${language}-${size}-${index + 1}`,
          await page.screenshot(),
        );
      }
      await context.close();
    }),
  );

  for (const [language, words] of Object.entries(WORDS)) {
    const page = await browser.newPage({
      locale: language === "fr" ? "fr-FR" : "en-US",
    });
    await page.goto("http://localhost:5219/");
    const books = await page.evaluate(
      async (words) => (await import("/site/examples.mjs")).exampleBooks(words),
      words,
    );
    for (const [index, { name, book, picture }] of books.entries()) {
      await writeFile(new URL(`${name}.drawit.json`, examples), stable(book));
      console.log(`${name}: ${Math.round(book.length / 1000)} kB`);
      await save(
        page,
        `${language}-sheet-${index + 1}`,
        Buffer.from(picture, "base64"),
      );
    }
    await page.close();
  }

  // The French preview of a shared link; the English one is that of the app.
  const page = await browser.newPage({
    viewport: { width: 1280, height: 640 },
  });
  await page.goto("http://localhost:5219/fr/");
  await page.evaluate(async () => {
    const title = document.querySelector("h1").innerHTML;
    document.body.innerHTML = `
      <div style="position: absolute; inset: 0; overflow: hidden; background: var(--desk)">
        <div style="position: absolute; left: 64px; top: 128px; width: 450px">
          <p class="brand" style="font-size: 34px; gap: 15px; margin-bottom: 28px">
            <img src="/favicon.svg" alt="" width="46" height="46" /> Drawit
          </p>
          <h1 style="font-size: 54px">${title}</h1>
          <p style="margin-top: 28px; font-size: 26px; color: var(--muted)">
            Gratuit, hors ligne, sans compte
          </p>
        </div>
        <div class="window" style="position: absolute; left: 560px; top: 64px; width: 880px">
          <img src="/site/captures/fr-desk-1.webp" alt="" />
        </div>
      </div>`;
    await Promise.all([...document.images].map((image) => image.decode()));
    await document.fonts.ready;
  });
  await page.screenshot({ path: "public/social-fr.png" });
} finally {
  await browser.close();
  await server.close();
}
