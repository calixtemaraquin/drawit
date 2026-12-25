import { expect, test } from "@playwright/test";
import { PDFDocument, PDFName } from "pdf-lib";
import { downloadDrawing, openDrawing } from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });

async function savedBook(page) {
  return JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
}

async function typeEquation(page, tex) {
  const dialog = page.getByRole("dialog", { name: "Equation" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("LaTeX").fill(tex);
  await expect(dialog.locator(".equation-preview img")).toBeVisible();
  return dialog;
}

test("inserts an equation with Ctrl+M, edits it on double-click and exports it as vector paths", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await page.keyboard.press("Control+m");
  const dialog = await typeEquation(page, "\\frac{x^2 + 1}{\\sqrt{x}}");
  await expect(
    dialog.getByRole("img", { name: "\\frac{x^2 + 1}{\\sqrt{x}}" }),
  ).toBeVisible();
  await dialog.getByLabel("LaTeX").press("Enter");
  await expect(dialog).toHaveCount(0);

  let book = await savedBook(page);
  const [equation] = book.pages[0].json.objects;
  expect(equation.type).toBe("Group");
  expect(equation.latex).toBe("\\frac{x^2 + 1}{\\sqrt{x}}");
  expect(equation.equationSize).toBe(40);
  expect(equation.objects.some((part) => part.type === "Path")).toBe(true);

  const box = await canvas.boundingBox();
  await canvas.dblclick({
    position: { x: box.width / 2, y: box.height / 2 },
  });
  const edit = page.getByRole("dialog", { name: "Edit equation" });
  await expect(edit.getByLabel("LaTeX")).toHaveValue(
    "\\frac{x^2 + 1}{\\sqrt{x}}",
  );
  await edit.getByLabel("LaTeX").fill("e^{i\\pi} + 1 = 0");
  await edit.getByLabel("Large").check();
  await expect(edit.locator(".equation-preview img")).toBeVisible();
  await button(edit, "Update equation").click();
  await expect(edit).toHaveCount(0);

  book = await savedBook(page);
  expect(book.pages[0].json.objects).toHaveLength(1);
  const [updated] = book.pages[0].json.objects;
  expect(updated.latex).toBe("e^{i\\pi} + 1 = 0");
  expect(updated.equationSize).toBe(56);
  expect(updated.id).toBe(equation.id);

  const pdf = await PDFDocument.load(
    await downloadDrawing(page, /^Book as PDF/),
  );
  const resources = pdf.getPage(0).node.Resources();
  const xObjects = resources?.lookup(PDFName.of("XObject"));
  expect(xObjects?.keys().length ?? 0).toBe(0);
});

test("explains TeX errors and keeps insertion disabled", async ({ page }) => {
  await openDrawing(page);
  await page.keyboard.press("Control+m");
  const dialog = page.getByRole("dialog", { name: "Equation" });
  await dialog.getByLabel("LaTeX").fill("\\frac{a}{");
  await expect(dialog.getByRole("status")).toHaveText(
    "Formula error: Missing close brace",
  );
  await expect(button(dialog, "Insert equation")).toBeDisabled();
  await button(dialog, "Fraction").click();
  await expect(dialog.getByLabel("LaTeX")).toHaveValue("\\frac{a}{\\frac{}{}");
});

test("the slash menu inserts at the pointer and changes the sheet paper", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + 200, box.y + 150);
  await page.keyboard.press("/");
  const menu = page.getByRole("dialog", { name: "Insert" });
  await expect(menu.getByRole("option").first()).toHaveText(/^Equation/);
  await menu.getByRole("combobox").fill("seyes");
  await expect(menu.getByRole("option")).toHaveText(["Seyès paper"]);
  await menu.getByRole("combobox").press("Enter");
  await expect(menu).toHaveCount(0);

  await page.mouse.move(box.x + 260, box.y + 180);
  await page.keyboard.press("/");
  await menu.getByRole("combobox").fill("formula");
  await menu.getByRole("combobox").press("Enter");
  const dialog = await typeEquation(page, "\\pi r^2");
  await dialog.getByLabel("LaTeX").press("Enter");
  await expect(dialog).toHaveCount(0);

  await page.keyboard.press("Control+m");
  const centred = await typeEquation(page, "x");
  await centred.getByLabel("LaTeX").press("Enter");
  await expect(centred).toHaveCount(0);

  const book = await savedBook(page);
  const [sheet] = book.pages;
  expect(sheet.paper).toBe("seyes");
  const [atPointer, inMiddle] = sheet.json.objects;
  const middle = (object) => object.left + (object.width * object.scaleX) / 2;
  // The pointer was left of the middle of the view, and so is the equation.
  expect(atPointer.latex).toBe("\\pi r^2");
  expect(middle(atPointer)).toBeLessThan(middle(inMiddle) - 100);

  await page.getByRole("button", { name: /^Sheets 1 \/ 1/ }).click();
  await expect(page.getByLabel("Paper")).toHaveValue("seyes");
  await page.getByLabel("Paper").selectOption("graph");
  await page.keyboard.press("Escape");
  expect((await savedBook(page)).pages[0].paper).toBe("graph");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  expect((await savedBook(page)).pages[0].paper).toBe("graph");
});

test("editing a resized equation keeps its size", async ({ page }) => {
  const canvas = await openDrawing(page);
  await page.keyboard.press("Control+m");
  const dialog = await typeEquation(page, "x^2 + 1");
  await dialog.getByLabel("LaTeX").press("Enter");
  await expect(dialog).toHaveCount(0);

  // Drag the bottom-right corner of the selection.
  const box = await canvas.boundingBox();
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const [before] = (await savedBook(page)).pages[0].json.objects;
  const zoom =
    parseFloat(await page.locator(".zoom-value").first().innerText()) / 100;
  const half = {
    x: (before.width * before.scaleX * zoom) / 2,
    y: (before.height * before.scaleY * zoom) / 2,
  };
  await page.mouse.move(middle.x + half.x, middle.y + half.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + half.x * 3, middle.y + half.y * 3, {
    steps: 5,
  });
  await page.mouse.up();
  const [resized] = (await savedBook(page)).pages[0].json.objects;
  expect(resized.scaleX).toBeGreaterThan(before.scaleX * 1.5);

  await page.keyboard.press("Control+k");
  await page
    .getByRole("combobox", { name: "Search commands" })
    .fill("Edit equation");
  await page.keyboard.press("Enter");
  const edit = page.getByRole("dialog", { name: "Edit equation" });
  await edit.getByLabel("LaTeX").fill("x^2 + 2");
  await expect(edit.locator(".equation-preview img")).toBeVisible();
  await button(edit, "Update equation").click();
  await expect(edit).toHaveCount(0);
  const [edited] = (await savedBook(page)).pages[0].json.objects;
  expect(edited.latex).toBe("x^2 + 2");
  expect(edited.scaleX).toBeCloseTo(resized.scaleX, 5);
  expect(edited.scaleY).toBeCloseTo(resized.scaleY, 5);

  // Choosing another size still changes it, in proportion.
  await page.keyboard.press("Control+k");
  await page
    .getByRole("combobox", { name: "Search commands" })
    .fill("Edit equation");
  await page.keyboard.press("Enter");
  await edit.getByLabel("Large").check();
  await expect(edit.locator(".equation-preview img")).toBeVisible();
  await button(edit, "Update equation").click();
  await expect(edit).toHaveCount(0);
  const [large] = (await savedBook(page)).pages[0].json.objects;
  // Saved scales are rounded to four decimals.
  expect(large.scaleX / edited.scaleX).toBeCloseTo(56 / 40, 2);
});

test("arrow keys keep the active choice of the slash menu in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDrawing(page);
  await page.keyboard.press("/");
  const menu = page.getByRole("dialog", { name: "Insert" });
  await menu.getByRole("combobox").press("ArrowUp");
  const last = menu.getByRole("option").last();
  await expect(last).toHaveAttribute("aria-selected", "true");
  await expect(last).toBeInViewport({ ratio: 1 });
});
