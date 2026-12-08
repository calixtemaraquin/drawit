import { expect, test } from "@playwright/test";
import { PDFDocument, rgb } from "pdf-lib";
import { openDrawing } from "./drawing.mjs";

test.use({ deviceScaleFactor: 2 });

const panel = (page) => page.getByRole("region", { name: "Tool settings" });
const presets = (page) =>
  panel(page).getByRole("list", { name: "Tool presets" }).getByRole("button");
const color = (page) => panel(page).getByLabel("Custom color");
const width = (page) =>
  panel(page).getByRole("slider", { name: "Stroke width" });
const smoothing = (page) =>
  panel(page).getByRole("slider", { name: "Stroke smoothing" });

async function key(canvas, shortcut) {
  await canvas.focus();
  await canvas.page().keyboard.press(shortcut);
}

async function savedPreferences(page, state) {
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const db = await new Promise((resolve, reject) => {
          const request = indexedDB.open("drawit");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          return await new Promise((resolve, reject) => {
            const request = db
              .transaction("projects")
              .objectStore("projects")
              .get("tool-preferences");
            request.onsuccess = () => resolve(request.result ?? null);
            request.onerror = () => reject(request.error);
          });
        } finally {
          db.close();
        }
      }),
    )
    .toMatchObject(state);
}

test("eyedropper samples the rendered PDF at Retina scale and remembers the color locally", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  const pdf = await PDFDocument.create();
  pdf.addPage([400, 300]).drawRectangle({
    x: 40,
    y: 110,
    width: 220,
    height: 100,
    color: rgb(0.17, 0.53, 0.77),
  });
  await page.getByTestId("import-file").setInputFiles({
    name: "color.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await key(canvas, "m");
  await key(canvas, "i");
  const eyedropper = page.getByRole("button", { name: "Eyedropper (I)" });
  await expect(eyedropper).toHaveAttribute("aria-pressed", "true");
  const area = await page.locator(".document-boundary").boundingBox();
  const x = area.x + area.width * (130 / 400);
  const y = area.y + area.height * (130 / 300);
  const expected = await page.locator("canvas.lower-canvas").evaluate(
    async (element, { x, y }) => {
      await new Promise(requestAnimationFrame);
      const area = element.getBoundingClientRect();
      const [r, g, b] = element
        .getContext("2d")
        .getImageData(
          Math.floor(((x - area.x) * element.width) / area.width),
          Math.floor(((y - area.y) * element.height) / area.height),
          1,
          1,
        ).data;
      return (
        "#" +
        [r, g, b]
          .map((channel) => channel.toString(16).padStart(2, "0"))
          .join("")
      );
    },
    { x, y },
  );
  expect(expected).not.toBe("#ffffff");
  await page.mouse.click(x, y);
  await expect(
    page.getByRole("button", { name: "Highlighter (M)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(color(page)).toHaveValue(expected);
  await expect(
    panel(page).getByRole("button", { name: `Recent color ${expected}` }),
  ).toBeVisible();

  await key(canvas, "b");
  await eyedropper.click();
  await page.mouse.click(x, y);
  await expect(
    page.getByRole("button", { name: "Pencil (B)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(color(page)).toHaveValue(expected);
  await savedPreferences(page, { recent: [expected] });
  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await expect(
    panel(page).getByRole("button", { name: `Recent color ${expected}` }),
  ).toBeVisible();
});

test("creates, edits, applies and deletes presets by name and number across reload", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await expect(presets(page)).toHaveCount(3);
  await presets(page).nth(1).click();
  await expect(presets(page).nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(width(page)).toHaveValue("8");
  await key(canvas, "1");
  await expect(presets(page).first()).toHaveAttribute("aria-pressed", "true");
  await expect(width(page)).toHaveValue("2");
  await expect(smoothing(page)).toHaveValue("0.45");
  await color(page).fill("#1337ab");
  await width(page).fill("7");
  await smoothing(page).fill("0.65");
  await panel(page).getByRole("button", { name: "Edit preset" }).click();
  await panel(page).getByLabel("Preset name").fill("Fine blue");
  await panel(page).getByRole("button", { name: "Save preset" }).click();
  await expect(
    panel(page).getByRole("button", { name: "Fine blue 1" }),
  ).toHaveCount(1);

  await key(canvas, "3");
  await expect(
    page.getByRole("button", { name: "Highlighter (M)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await color(page).fill("#f0ab47");
  await width(page).fill("9");
  await smoothing(page).fill("0.8");
  await panel(page).getByRole("button", { name: "New preset" }).click();
  await panel(page).getByLabel("Preset name").fill("Wide marker");
  await panel(page).getByRole("button", { name: "Save preset" }).click();
  await expect(
    panel(page).getByRole("button", { name: "Wide marker 4" }),
  ).toHaveCount(1);
  await key(canvas, "2");
  await panel(page).getByRole("button", { name: "Delete preset" }).click();
  await expect(presets(page).filter({ hasText: "Felt-tip" })).toHaveCount(0);

  await savedPreferences(page, {
    presets: [
      {
        name: "Fine blue",
        tool: "pencil",
        color: "#1337ab",
        width: 7,
        smoothing: 0.65,
      },
      { name: "Highlighter", tool: "marker" },
      {
        name: "Wide marker",
        tool: "marker",
        color: "#f0ab47",
        width: 9,
        smoothing: 0.8,
      },
    ],
  });
  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await key(canvas, "3");
  await expect(
    page.getByRole("button", { name: "Highlighter (M)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(color(page)).toHaveValue("#f0ab47");
  await expect(width(page)).toHaveValue("9");
  await expect(smoothing(page)).toHaveValue("0.8");
  await key(canvas, "1");
  await expect(color(page)).toHaveValue("#1337ab");
  await expect(width(page)).toHaveValue("7");
  await expect(smoothing(page)).toHaveValue("0.65");
});
