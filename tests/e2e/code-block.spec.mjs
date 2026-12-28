import { expect, test } from "@playwright/test";
import {
  downloadDrawing,
  goHome,
  insert,
  openAtActualSize,
  savedObjects,
} from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const SOURCE = "def carre(x):\n    # élève au carré\n    return x ** 2";

async function insertCode(page, source = SOURCE) {
  await insert(page, "Code");
  const dialog = page.getByRole("dialog", { name: "Code", exact: true });
  await dialog.getByLabel("Programming language").selectOption("Python");
  await dialog.getByRole("textbox", { name: "Code" }).fill(source);
  return dialog;
}

test("colours a listing, keeps it editable and finds it by its words", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  const dialog = await insertCode(page);
  const preview = dialog.getByRole("img", { name: "Preview" });
  await expect(preview).toHaveText(SOURCE);
  const colour = (word) =>
    preview
      .getByText(word, { exact: true })
      .evaluate((node) => getComputedStyle(node).color);
  expect(await colour("def")).toBe(await colour("return"));
  expect(await colour("def")).not.toBe(await colour("carre"));
  await button(dialog, "Insert").click();
  await expect(dialog).toHaveCount(0);

  const saved = async () =>
    JSON.parse(await downloadDrawing(page, /^Editable Drawit book/)).pages[0]
      .json.objects;
  const [block] = await saved();
  expect(block.code).toEqual({ language: "python", source: SOURCE });
  const text = block.objects.find(({ type }) => type === "Text");
  expect(text.text).toBe(SOURCE);
  expect(text.styles[0]).toMatchObject({ start: 0, end: 3 });

  await canvas.dblclick({
    position: { x: block.left + 30, y: block.top + 30 },
  });
  const edit = page.getByRole("dialog", { name: "Edit code" });
  await expect(edit.getByRole("textbox", { name: "Code" })).toHaveValue(SOURCE);
  await edit.getByLabel("Programming language").selectOption("Plain text");
  await edit.getByRole("textbox", { name: "Code" }).fill("rien\tde plus");
  await button(edit, "Update").click();
  const [changed, ...others] = await saved();
  expect(others).toEqual([]);
  expect(changed.id).toBe(block.id);
  expect([changed.left, changed.top]).toEqual([block.left, block.top]);
  expect(changed.code).toEqual({ language: "text", source: "rien\tde plus" });
  expect(changed.objects.find(({ type }) => type === "Text").styles).toEqual(
    [],
  );

  await goHome(page);
  await page.keyboard.press("Control+k");
  await page
    .getByRole("combobox", { name: "Search commands" })
    .fill("rien de plus");
  await expect(
    page.getByRole("option", { name: "rien de plus" }),
  ).toBeVisible();
});

test("a listing stays text in a PDF, with its colours", async ({ page }) => {
  await openAtActualSize(page);
  await button(await insertCode(page), "Insert").click();
  const bytes = await downloadDrawing(page, /^Book as PDF/);
  const { ink, picture } = await page.evaluate(async (bytes) => {
    const { pdfInk } = await import("/tests/e2e/pdf-browser.mjs");
    return pdfInk(bytes);
  }, Array.from(bytes));
  expect(picture).toBe(false);
  expect(ink.map(([word]) => word).join("")).toBe(SOURCE.replace(/\n/g, ""));
  const fill = (word) => ink.find(([text]) => text.trim() === word)[1];
  expect(fill("def")).toEqual([160, 22, 104]);
  expect(fill("carre")).toEqual([102, 57, 186]);
  expect(fill("# élève au carré")).toEqual([95, 100, 112]);
});

test("nothing is inserted while the listing is empty", async ({ page }) => {
  await openAtActualSize(page);
  const dialog = await insertCode(page, "  \n ");
  await expect(button(dialog, "Insert")).toBeDisabled();
  await button(dialog, "Cancel").click();
  await expect(dialog).toHaveCount(0);
  expect(await savedObjects(page)).toEqual([]);
});
