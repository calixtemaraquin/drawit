import { expect, test } from "@playwright/test";
import { insert, openAtActualSize, openDrawing } from "./drawing.mjs";
import { exerciseFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const VOICES = [
  { name: "Online", lang: "en-US", localService: false },
  { name: "Samantha", lang: "en-US", localService: true },
  { name: "Thomas", lang: "fr-FR", localService: true },
];

// Test browsers have no voice: this one notes what it is asked to say.
async function speech(page, voices = VOICES) {
  await page.addInitScript((voices) => {
    window.spoken = [];
    let queue = [];
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => voices,
        speak(utterance) {
          queue.push(utterance);
          window.spoken.push([utterance.voice.name, utterance.text]);
        },
        cancel() {
          const cut = queue;
          queue = [];
          for (const item of cut) item.onerror?.({ error: "canceled" });
        },
      },
    });
    window.finishSpeech = () => {
      for (const item of queue.splice(0)) item.onend?.();
    };
  }, voices);
}
const spoken = (page) => page.evaluate(() => window.spoken);

async function write(page, text, x, y) {
  const canvas = page.locator("canvas.upper-canvas");
  await page.keyboard.press("t");
  await canvas.click({ position: { x, y } });
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
}

test("reads the statement of an exercise with a voice of the device, and stops", async ({
  page,
}) => {
  await speech(page);
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "TD.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await exerciseFixture()),
  });
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await dialog.locator(".exercise-title", { hasText: "Exercice 3" }).click();
  await button(dialog, "Import 1 exercise").click();
  await expect(page.getByText("Added 1 exercise sheet.")).toBeVisible();
  // What the student answered is not part of the statement.
  await write(page, "My answer", 200, 600);

  await insert(page, "Read aloud");
  const notice = page.getByRole("group", { name: "Reading aloud" });
  await expect(notice).toBeVisible();
  const said = await spoken(page);
  expect(new Set(said.map(([voice]) => voice))).toEqual(new Set(["Samantha"]));
  const text = said.map(([, part]) => part).join(" ");
  expect(text).toMatch(/^Exercice 3 .*justify each step\./);
  expect(text).not.toContain("My answer");

  await button(notice, "Stop").click();
  await expect(notice).toHaveCount(0);

  // It goes away by itself at the end.
  await insert(page, "Read aloud");
  await expect(notice).toBeVisible();
  await page.evaluate(() => window.finishSpeech());
  await expect(notice).toHaveCount(0);
});

test("reads the selection, or the sheet from top to bottom without the hidden answers", async ({
  page,
}) => {
  await speech(page);
  const canvas = await openAtActualSize(page);
  await write(page, "Donner la formule de la dérivée.", 300, 500);
  await write(page, "Quelle est la question ?", 300, 300);
  await write(page, "La réponse secrète est ici.", 300, 700);
  await insert(page, "Hide an answer");
  const { x, y } = await canvas.boundingBox();
  await page.mouse.move(x + 280, y + 680);
  await page.mouse.down();
  await page.mouse.move(x + 1000, y + 780, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.press("Escape");

  await insert(page, "Read aloud");
  await expect
    .poll(() => spoken(page))
    .toEqual([
      ["Thomas", "Quelle est la question ?"],
      ["Thomas", "Donner la formule de la dérivée."],
    ]);
  await insert(page, "Stop reading");
  await expect(page.getByRole("group", { name: "Reading aloud" })).toHaveCount(
    0,
  );

  await canvas.click({ position: { x: 350, y: 520 } });
  await insert(page, "Read aloud");
  await expect
    .poll(async () => (await spoken(page)).slice(2))
    .toEqual([["Thomas", "Donner la formule de la dérivée."]]);
});

test("says why it cannot read", async ({ page }) => {
  await speech(page, [VOICES[0]]);
  await openAtActualSize(page);
  await insert(page, "Read aloud");
  await expect(
    page.getByText("There is no text to read on this sheet."),
  ).toBeVisible();
  await write(page, "Compute the value of the sum.", 300, 300);
  await insert(page, "Read aloud");
  await expect(
    page.getByText("This device has no English voice installed."),
  ).toBeVisible();
  expect(await spoken(page)).toEqual([]);
});
