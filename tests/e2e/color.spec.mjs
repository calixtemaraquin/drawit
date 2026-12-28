import { expect, test } from "@playwright/test";
import { downloadDrawing, openDrawing } from "./drawing.mjs";

const RED = "#d96572";

async function command(page, name) {
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill(name);
  await page.keyboard.press("Enter");
}

async function colored(page) {
  await page.locator("button[aria-controls=tool-settings]").click();
  await page.getByRole("button", { name: `Color ${RED}` }).click();
  const book = JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
  return book.pages[0].json.objects.at(-1).objects;
}

test("colors the lines and the text of a selected table", async ({ page }) => {
  await openDrawing(page);
  await page.keyboard.press("Shift+T");
  await page.getByRole("spinbutton", { name: "Rows" }).press("Enter");
  await expect(page.getByText("Table added.")).toBeVisible();
  const parts = await colored(page);
  const lines = parts.filter((part) => part.type === "Line");
  const cells = parts.filter((part) => part.type === "Textbox");
  expect(new Set(lines.map((line) => line.stroke))).toEqual(new Set([RED]));
  expect(new Set(cells.map((cell) => cell.fill))).toEqual(new Set([RED]));
});

test("colors a selected equation", async ({ page }) => {
  await openDrawing(page);
  await page.keyboard.press("Control+m");
  const dialog = page.getByRole("dialog", { name: "Equation" });
  await dialog.getByLabel("LaTeX").fill("\\frac{x}{2}");
  await expect(dialog.locator(".equation-preview img")).toBeVisible();
  await dialog.getByLabel("LaTeX").press("Enter");
  await expect(dialog).toHaveCount(0);
  const parts = await colored(page);
  expect(new Set(parts.map((part) => part.fill))).toEqual(new Set([RED]));
});

test("colors the edges of a selected surface and keeps its shading", async ({
  page,
}) => {
  await openDrawing(page);
  await command(page, "Insert a solid");
  const dialog = page.getByRole("dialog", { name: "Solid or surface" });
  await dialog
    .getByRole("combobox", { name: "Figure", exact: true })
    .selectOption("surface");
  await dialog.getByRole("button", { name: "Insert figure" }).click();
  await expect(dialog).toHaveCount(0);
  const faces = await colored(page);
  expect(new Set(faces.map((face) => face.stroke))).toEqual(new Set([RED]));
  expect(new Set(faces.map((face) => face.fill)).size).toBeGreaterThan(1);
});
