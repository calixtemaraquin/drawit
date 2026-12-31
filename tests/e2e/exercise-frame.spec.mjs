import { expect, test } from "@playwright/test";
import { audit } from "./audit.mjs";
import { downloadDrawing, openDrawing } from "./drawing.mjs";
import { exerciseFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const edge = (scope, name) =>
  scope.getByRole("slider", { name: `${name} edge` });
const at = async (slider) => Number(await slider.getAttribute("aria-valuenow"));
// A drag can end before its last move is drawn.
const expectSoon = (slider) => expect.poll(() => at(slider));

async function openFrame(page, title) {
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "cours1.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await exerciseFixture()),
  });
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await button(dialog, `Adjust the frame of ${title}`).click();
  await expect(edge(dialog, "Top")).toBeVisible();
  return dialog;
}

async function drag(page, handle, dx, dy) {
  const box = await handle.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
}

async function importedExercise(page, dialog) {
  await button(dialog, "Import 1 exercise").click();
  await expect(page.getByText("Added 1 exercise sheet.")).toBeVisible();
  const book = JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
  return book.pages[1].json.objects[0];
}

test("the frame of a found exercise is dragged by its edges and corners", async ({
  page,
}) => {
  const dialog = await openFrame(page, "Exercice 1 (4 points)");
  const [top, right, bottom, left] = ["Top", "Right", "Bottom", "Left"].map(
    (name) => edge(dialog, name),
  );
  // It starts around the text, not over the whole width that was searched.
  expect(await at(left)).toBeGreaterThan(5);
  expect(await at(right)).toBeLessThan(80);
  const before = await Promise.all([top, right, bottom, left].map(at));

  const { height, width } = await dialog.locator(".crop-page").boundingBox();
  // Two of the four lines, then without the end of each line.
  await drag(page, bottom, 0, -height * 0.035);
  await expectSoon(bottom).toBeCloseTo(before[2] - 3.5, 0);
  await drag(
    page,
    dialog.locator('.crop-handle[data-x="1"][data-y="-1"]'),
    -width * 0.1,
    -height * 0.02,
  );
  await expectSoon(right).toBeCloseTo(before[1] - 10, 0);
  await expectSoon(top).toBeCloseTo(before[0] - 2, 0);
  expect(await at(left)).toBe(before[3]);

  await button(dialog, "Done").click();
  // The exercise is chosen, and Enter would import it.
  const box = dialog.getByRole("checkbox", { name: /^Exercice 1/ });
  await expect(box).toBeChecked();
  await expect(box).toBeFocused();
  const image = await importedExercise(page, dialog);
  expect(image.statement).toMatch(/^Exercice 1 \(4 points\) Line 1: .* Line 2/);
  expect(image.statement).not.toContain("Line 4");
});

test("the keyboard moves the frame, and the found one comes back", async ({
  page,
}) => {
  const dialog = await openFrame(page, "Exercice 1 (4 points)");
  await expect(
    dialog.getByRole("heading", { name: "Frame of Exercice 1 (4 points)" }),
  ).toBeFocused();
  const restore = button(dialog, "Restore the frame");
  await expect(restore).toBeDisabled();
  await page.keyboard.press("Tab");
  const bottom = edge(dialog, "Bottom");
  const start = await at(bottom);
  await expect(edge(dialog, "Top")).toBeFocused();
  await bottom.focus();
  await page.keyboard.press("ArrowDown");
  expect(await at(bottom)).toBeCloseTo(start + 0.5, 1);
  await page.keyboard.press("Shift+ArrowUp");
  expect(await at(bottom)).toBeCloseTo(start - 4.5, 1);
  // Across the edge, an arrow does nothing.
  await page.keyboard.press("ArrowLeft");
  expect(await at(bottom)).toBeCloseTo(start - 4.5, 1);
  await audit(page);

  await dialog.getByText("Adjust crop").click();
  await dialog.getByLabel("Height (%)").fill("30");
  expect(await at(bottom)).toBeCloseTo((await at(edge(dialog, "Top"))) + 30, 0);

  await restore.click();
  expect(await at(bottom)).toBe(start);

  // Escape goes back to the list and leaves the dialog open.
  await bottom.press("Escape");
  await expect(
    dialog.getByRole("list", { name: "Exercises found in the PDF" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("img", { name: /^Cropped preview of Exercice 1/ }),
  ).toBeVisible();
});

test("each page of an exercise has its own frame, and the parts stay lined up", async ({
  page,
}) => {
  const dialog = await openFrame(page, "Exercice 2 (6 points)");
  const pages = dialog.getByRole("group", { name: "Pages" });
  await expect(button(pages, "Page 1")).toHaveAttribute("aria-pressed", "true");
  const first = await at(edge(dialog, "Top"));
  await button(pages, "Page 2").click();
  await expect(dialog.getByRole("img", { name: "Page 2" })).toBeVisible();
  const left = edge(dialog, "Left");
  await expect(left).toBeVisible();
  expect(await at(edge(dialog, "Top"))).not.toBe(first);
  // The frame of page 2 now starts at the edge of the page, further left than
  // the one of page 1: its lines must not move sideways.
  await left.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowLeft");
  expect(await at(left)).toBe(0);
  await button(pages, "Page 1").click();
  await expect(left).toBeVisible();
  for (let i = 0; i < 2; i++) await left.press("ArrowLeft");
  expect(await at(left)).toBeGreaterThan(5);
  await button(dialog, "Done").click();

  const { src } = await importedExercise(page, dialog);
  // The first dark column of the top half and of the last lines.
  const [above, below] = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const start = (from, to) => {
      const y = Math.round(from * image.height);
      const { data } = context.getImageData(
        0,
        y,
        image.width,
        Math.round(to * image.height) - y,
      );
      let first = image.width;
      for (let i = 0; i < data.length; i += 4)
        if (data[i] < 128) first = Math.min(first, (i / 4) % image.width);
      return first;
    };
    return [start(0.2, 0.5), start(0.85, 1)];
  }, src);
  expect(Math.abs(above - below)).toBeLessThanOrEqual(2);
});

test("an empty frame says so instead of cropping forever", async ({ page }) => {
  const dialog = await openFrame(page, "Exercice 1 (4 points)");
  await dialog.getByText("Adjust crop").click();
  for (const [name, value] of [
    ["Top (%)", "45"],
    ["Height (%)", "5"],
  ])
    await dialog.getByLabel(name).fill(value);
  await button(dialog, "Done").click();
  await expect(
    dialog.locator(".exercise-preview").getByText("This exercise looks empty."),
  ).toBeVisible();
});

test("a crop is adjusted by its handles too", async ({ page }) => {
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "cours1.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await exerciseFixture()),
  });
  await page.getByRole("tab", { name: "Pages 2" }).click();
  await button(page, "Import 2 pages").click();
  await expect(page.getByText("Added 2 PDF sheets.")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("/clip");
  await page.keyboard.press("Enter");
  const clip = page.getByRole("dialog", { name: "Clip from PDF" });
  await button(clip, "Exercice 1").click();
  const [top, bottom] = [edge(clip, "Top"), edge(clip, "Bottom")];
  const before = [await at(top), await at(bottom)];
  const { height } = await clip.locator(".clip-preview").boundingBox();
  await drag(page, bottom, 0, height * 0.1);
  await expectSoon(bottom).toBeCloseTo(before[1] + 10, 0);
  // The press on a handle did not start another frame.
  expect(await at(top)).toBe(before[0]);
  await button(clip, "Insert clip").click();
  await expect(clip).toHaveCount(0);
  const book = JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
  const { region } = book.pages
    .flatMap((sheet) => sheet.json.objects)
    .find((object) => object.pdfClip).pdfClip;
  expect((region.y + region.height) * 100).toBeCloseTo(before[1] + 10, 0);
});
