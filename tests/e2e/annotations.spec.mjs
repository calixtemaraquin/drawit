import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { confirmPdfPages, openDrawing, pointer } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

async function choose(page, name) {
  await page.getByRole("button", { name: "Annotation tools" }).click();
  await page
    .getByRole("region", { name: "Annotation tools" })
    .getByRole("button", { name })
    .click();
}

async function edit(page, key) {
  await page.locator("canvas.upper-canvas").focus();
  await page.keyboard.press(key);
}

async function draw(canvas, from, to = from, extra = {}) {
  const options = { pointerType: "mouse", ...extra };
  await pointer(canvas, "pointerdown", ...from, options);
  if (from !== to) await pointer(canvas, "pointermove", ...to, options);
  await pointer(canvas, "pointerup", ...to, options);
}

async function download(page, name) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = page.waitForEvent("download", { timeout: 12000 });
  await page.getByRole("button", { name }).click();
  return readFile(await (await download).path());
}

async function marks(page) {
  const bundle = JSON.parse(await download(page, /^Editable Drawit book/));
  return bundle.pages.find(({ id }) => id === bundle.activePage).json.objects;
}

async function pdfSummary(page) {
  return page.evaluate(
    async (bytes) => {
      const { annotationPDFSummary } =
        await import("/tests/e2e/pdf-browser.mjs");
      return annotationPDFSummary(bytes);
    },
    Array.from(await download(page, /^Book as PDF/)),
  );
}

test("line, arrow, checkbox, cross and custom stamp survive history and export as vectors", async ({
  page,
}) => {
  test.setTimeout(60000);
  const canvas = await openDrawing(page);
  await edit(page, "l");
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await page.getByLabel("Line style").selectOption("dotted");
  await page.getByLabel("Line width").fill("5");
  await draw(canvas, [130, 115], [255, 150], { shiftKey: true });
  const undo = page.getByRole("button", { name: /^Undo/ });
  const redo = page.getByRole("button", { name: /^Redo/ });
  await edit(page, "Control+z");
  await expect(undo).toBeDisabled();
  await edit(page, "Control+Shift+z");
  await expect(redo).toBeDisabled();

  await edit(page, "a");
  await page.getByLabel("Arrowheads").selectOption("double");
  await page.getByLabel("Line style").selectOption("dashed");
  await draw(canvas, [160, 185], [305, 210]);
  await edit(page, "Control+z");
  await expect(redo).toBeEnabled();
  await edit(page, "Control+Shift+z");
  await expect(redo).toBeDisabled();

  await choose(page, "Checkbox");
  await draw(canvas, [135, 240]);
  await draw(canvas, [146, 250]);
  await edit(page, "Control+z");
  await expect(redo).toBeEnabled();
  await edit(page, "Control+Shift+z");
  await expect(redo).toBeDisabled();
  await page.getByLabel("Mark").selectOption("cross");
  await draw(canvas, [200, 240]);
  await draw(canvas, [212, 250]);
  await edit(page, "Control+z");
  await expect(redo).toBeEnabled();
  await edit(page, "Control+Shift+z");
  await expect(redo).toBeDisabled();

  await choose(page, "Stamp");
  await page.getByLabel("Stamp preset").selectOption("REVIEWED");
  await expect(page.getByLabel("Stamp text")).toHaveValue("REVIEWED");
  await page.getByLabel("Stamp text").fill("RELEASE ÉTÉ");
  await page.getByLabel("Annotation color").fill("#aa2233");
  await draw(canvas, [135, 310]);
  await edit(page, "Control+z");
  await expect(redo).toBeEnabled();
  await edit(page, "Control+Shift+z");

  const [line, arrow, check, cross, stamp] = await marks(page);
  expect(
    [line, arrow, check, cross, stamp].map(
      ({ annotationKind }) => annotationKind,
    ),
  ).toEqual(["line", "arrow", "check", "check", "stamp"]);
  expect(line.objects[0].strokeWidth).toBe(5);
  const { x1, x2, y1, y2 } = line.objects[0];
  expect(Math.atan2(y2 - y1, x2 - x1)).toBeCloseTo(Math.PI / 12);
  expect(line.objects[0].strokeDashArray[0]).toBe(0.01);
  expect(arrow.objects.map(({ type }) => type)).toEqual([
    "Line",
    "Path",
    "Path",
  ]);
  expect(arrow.objects[0].strokeDashArray[0]).toBeGreaterThan(5);
  expect(check.objects[1].visible).toBe(true);
  expect(cross).toMatchObject({ label: "Cross box" });
  expect(cross.objects[1].visible).toBe(true);
  expect(stamp.objects[1]).toMatchObject({
    text: "RELEASE ÉTÉ",
    fill: "#aa2233",
  });

  const [pdf] = await pdfSummary(page);
  expect(pdf.images).toBe(0);
  expect(pdf.shapes).toBeGreaterThanOrEqual(8);
  expect(pdf.text).toContain("RELEASE ÉTÉ");
});

test("notes export as Text annotations and a saved signature can be reused after reload", async ({
  page,
}) => {
  test.setTimeout(60000);
  const canvas = await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture()),
  });
  await confirmPdfPages(page);
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 4" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next sheet" }).click();
  await expect(
    page.getByRole("button", { name: "Sheets 3 / 4" }),
  ).toBeVisible();
  const surface = await canvas.boundingBox();
  const sheet = await page.locator(".document-boundary").boundingBox();
  const pin = [
    sheet.x - surface.x + sheet.width / 4,
    sheet.y - surface.y + sheet.height / 4,
  ];

  await choose(page, "Note");
  await draw(canvas, pin);
  const editor = page.getByRole("form", { name: "Edit sheet note" });
  await editor.getByLabel("Note").fill("Review this area — merci");
  await editor.getByRole("button", { name: "Save note" }).click();
  const notes = page.getByRole("button", { name: "Sheet notes" });
  await expect(notes).toBeVisible();
  await edit(page, "Control+z");
  await expect(notes).toHaveCount(0);
  await edit(page, "Control+Shift+z");
  await notes.click();
  await page
    .getByRole("region", { name: "Notes on this sheet" })
    .getByText("Review this area — merci")
    .click();
  await expect(editor.getByLabel("Note")).toHaveValue(
    "Review this area — merci",
  );
  await editor.getByRole("button", { name: "Cancel" }).click();

  const area = await canvas.boundingBox();
  await draw(canvas, [area.width / 2, area.height / 2]);
  await expect(editor.getByLabel("Note")).toHaveValue(
    "Review this area — merci",
  );
  await editor.getByRole("button", { name: "Cancel" }).click();

  await choose(page, "Signature");
  const dialog = page.getByRole("dialog", { name: "Draw signature" });
  const pad = await dialog
    .getByRole("img", { name: "Signature drawing area" })
    .boundingBox();
  await page.mouse.move(pad.x + 25, pad.y + 48);
  await page.mouse.down();
  await page.mouse.move(pad.x + 65, pad.y + 20, { steps: 8 });
  await page.mouse.move(pad.x + 110, pad.y + 47, { steps: 8 });
  await page.mouse.up();
  await dialog.getByRole("button", { name: "Save signature" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Insert saved signature" }).click();
  await edit(page, "Control+z");
  expect(
    (await marks(page)).map(({ annotationKind }) => annotationKind),
  ).toEqual(["note"]);
  await edit(page, "Control+Shift+z");
  expect((await marks(page))[1].objects[0].type).toBe("Path");

  await edit(page, "v");
  const group = (await marks(page))[1];
  const bounds = await page.locator(".document-boundary").boundingBox();
  const zoom = bounds.width / 560;
  await page.mouse.click(
    bounds.x + (group.left + (group.width * group.scaleX) / 2) * zoom,
    bounds.y + (group.top + (group.height * group.scaleY) / 2) * zoom,
  );
  await expect(
    page.getByRole("button", { name: "Duplicate selection" }),
  ).toBeVisible();
  const x = bounds.x + (group.left + group.width * group.scaleX) * zoom + 4;
  const y = bounds.y + (group.top + group.height * group.scaleY) * zoom + 4;
  await page.mouse.move(x, y);
  await expect
    .poll(() => canvas.evaluate((element) => element.style.cursor))
    .toMatch(/resize$/);
  await page.mouse.down();
  await page.mouse.move(x + 32, y + 18, { steps: 8 });
  await page.mouse.up();
  const resized = (await marks(page))[1];
  expect(resized.scaleX).toBeGreaterThan(group.scaleX);

  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await expect(
    page.getByRole("button", { name: "Sheets 3 / 4" }),
  ).toBeVisible();
  await choose(page, "Signature");
  await page.getByRole("button", { name: "Insert saved signature" }).click();
  expect(
    (await marks(page)).map(({ annotationKind }) => annotationKind),
  ).toEqual(["note", "signature", "signature"]);

  const pdf = (await pdfSummary(page))[2];
  expect(pdf.rotation).toBe(90);
  expect(pdf.images).toBe(0);
  expect(pdf.shapes).toBeGreaterThanOrEqual(3);
  expect(pdf.text).toContain("Original page 2");
  expect(pdf.notes).toHaveLength(1);
  expect(pdf.notes[0].text).toBe("Review this area — merci");
  const [left, bottom, right, top] = pdf.notes[0].rect;
  expect(left).toBeGreaterThan(20);
  expect(bottom).toBeGreaterThan(30);
  expect(right).toBeLessThan(410);
  expect(top).toBeLessThan(310);
});
