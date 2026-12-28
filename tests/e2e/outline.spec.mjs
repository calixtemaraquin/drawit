import { expect, test } from "@playwright/test";
import { confirmPdfPages, openDrawing, savedObjects } from "./drawing.mjs";
import { exerciseFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });

const importPdf = async (page) =>
  page.getByTestId("import-file").setInputFiles({
    name: "TD.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await exerciseFixture()),
  });

test("the outline of a book leads to its exercises", async ({ page }) => {
  await openDrawing(page);
  const sidebar = page.getByRole("complementary", { name: "Books and sheets" });
  await expect(sidebar.getByRole("tab")).toHaveCount(0);

  await importPdf(page);
  await page.getByRole("tab", { name: "Pages 2" }).click();
  await confirmPdfPages(page);
  await expect(button(page, "Sheets 2 / 3")).toBeVisible();
  await sidebar.getByRole("tab", { name: "Contents" }).click();
  const outline = sidebar.getByRole("tabpanel", { name: "Contents" });
  await expect(outline.getByRole("button")).toHaveText([
    /^Exercice 1\s*2$/,
    /^Exercice 2\s*2$/,
    /^Exercice 3\s*3$/,
  ]);

  const third = outline.getByRole("button", { name: /Exercice 3/ });
  await third.click();
  await expect(button(page, "Sheets 3 / 3")).toBeVisible();
  await expect(third).toHaveAttribute("aria-current", "true");
  // Its title, a quarter down the sheet, is now at the top of the screen.
  const fromTop = async () => {
    const sheet = await page.locator(".document-boundary").boundingBox();
    const frame = await page.locator("canvas.upper-canvas").boundingBox();
    return sheet.y + (sheet.height * (842 - 632)) / 842 - frame.y;
  };
  await expect
    .poll(async () => Math.abs((await fromTop()) - 40))
    .toBeLessThan(20);

  await sidebar.getByRole("tab", { name: "Sheets" }).click();
  await expect(sidebar.locator(".sheet-list-item")).toHaveCount(3);
});

test("an exercise cut out of its PDF is in the outline too", async ({
  page,
}) => {
  await openDrawing(page);
  await importPdf(page);
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await dialog.locator(".exercise-title", { hasText: "Exercice 2" }).click();
  await button(dialog, "Import 1 exercise").click();
  await expect(page.getByText("Added 1 exercise sheet.")).toBeVisible();
  await page.getByRole("tab", { name: "Contents" }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Contents" }).getByRole("button"),
  ).toHaveText(/^Exercice 2\s*2$/);
});

test("exercises are ticked off in the outline or on their sheet", async ({
  page,
}) => {
  await openDrawing(page);
  await importPdf(page);
  await page.getByRole("tab", { name: "Pages 2" }).click();
  await confirmPdfPages(page);
  await page.getByRole("tab", { name: "Contents" }).click();
  const outline = page.getByRole("tabpanel", { name: "Contents" });
  await expect(outline.getByText("0 of 3 exercises done")).toBeVisible();

  // A box is added beside the title, on the sheet of the exercise.
  const third = outline.getByRole("checkbox", { name: "Exercice 3" });
  await third.click();
  await expect(third).toBeChecked();
  await expect(outline.getByText("1 of 3 exercises done")).toBeVisible();
  await expect(button(page, "Sheets 3 / 3")).toBeVisible();
  await expect(button(page, "Pencil (B)")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Control+z");
  await expect(third).not.toBeChecked();
  await page.keyboard.press("Control+Shift+z");
  await expect(third).toBeChecked();

  // The same box again, from the sheet then from the outline.
  const sheet = await page.locator(".document-boundary").boundingBox();
  const scale = sheet.width / 595;
  await page.keyboard.press("v");
  await page.mouse.click(sheet.x + 26 * scale, sheet.y + (842 - 632) * scale);
  await expect(third).not.toBeChecked();
  await third.press("Space");
  await expect(third).toBeChecked();
  const boxes = (await savedObjects(page)).filter(
    ({ annotationKind }) => annotationKind === "check",
  );
  expect(boxes).toHaveLength(1);
  expect(boxes[0].objects[1].visible).not.toBe(false);
});
