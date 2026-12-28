import { expect, test } from "@playwright/test";
import { PDFDocument, PDFName } from "pdf-lib";
import { downloadDrawing, openDrawing } from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });

async function savedBook(page) {
  return JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
}

async function openFigures(page) {
  await page.keyboard.press("Control+k");
  await page
    .getByRole("combobox", { name: "Search commands" })
    .fill("Insert a solid");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Solid or surface" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("draws a labelled cube in cavalier perspective, edits it and exports vectors", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  const dialog = await openFigures(page);
  const preview = dialog.getByRole("img", { name: "Preview of the figure" });
  // The three hidden edges meet at D: A–D–C and D–H.
  await expect(preview.locator('path[stroke-dasharray="8 6"]')).toHaveCount(2);
  await expect(preview.locator("text")).toHaveText([..."ABCDEFGH"]);
  await expect(dialog.getByLabel("Cavalier perspective")).toBeChecked();
  await button(dialog, "Insert figure").click();
  await expect(dialog).toHaveCount(0);

  let book = await savedBook(page);
  const [cube] = book.pages[0].json.objects;
  expect(cube.type).toBe("Group");
  expect(cube.solid).toMatchObject({ shape: "cube", width: 4, labelled: true });
  expect(cube.objects.filter((part) => part.type === "Text")).toHaveLength(8);
  expect(
    cube.objects.some((part) => part.strokeDashArray?.join() === "8,6"),
  ).toBe(true);

  const box = await canvas.boundingBox();
  await canvas.dblclick({ position: { x: box.width / 2, y: box.height / 2 } });
  const edit = page.getByRole("dialog", { name: "Edit figure" });
  await edit
    .getByRole("combobox", { name: "Figure", exact: true })
    .selectOption("cylinder");
  await edit.getByLabel("Free view").check();
  await expect(edit.getByLabel("Turn")).toBeVisible();
  await button(edit, "Update figure").click();
  await expect(edit).toHaveCount(0);

  book = await savedBook(page);
  expect(book.pages[0].json.objects).toHaveLength(1);
  const [cylinder] = book.pages[0].json.objects;
  expect(cylinder.solid.shape).toBe("cylinder");
  expect(cylinder.solid.view.kind).toBe("free");
  expect(cylinder.id).toBe(cube.id);

  const pdf = await PDFDocument.load(
    await downloadDrawing(page, /^Book as PDF/),
  );
  const xObjects = pdf
    .getPage(0)
    .node.Resources()
    ?.lookup(PDFName.of("XObject"));
  expect(xObjects?.keys().length ?? 0).toBe(0);
});

test("draws a surface from a formula and explains formula mistakes", async ({
  page,
}) => {
  await openDrawing(page);
  const dialog = await openFigures(page);
  await dialog
    .getByRole("combobox", { name: "Figure", exact: true })
    .selectOption("surface");
  const formula = dialog.getByRole("textbox", { name: "z =" });
  await formula.fill("x^2 + w");
  await expect(dialog.getByRole("status")).toHaveText("Unknown name “w”");
  await expect(button(dialog, "Insert figure")).toBeDisabled();
  await formula.fill("(x^2 - y^2) / 4");
  await expect(
    dialog.getByRole("img", { name: "Preview of the figure" }).locator("path"),
  ).toHaveCount(576);
  await button(dialog, "Insert figure").click();
  const book = await savedBook(page);
  const [surface] = book.pages[0].json.objects;
  expect(surface.solid).toMatchObject({
    shape: "surface",
    formula: "(x^2 - y^2) / 4",
  });
  expect(surface.objects).toHaveLength(576);
});

test("editing a flipped and turned figure keeps it so, in the same place", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  const dialog = await openFigures(page);
  await button(dialog, "Insert figure").click();
  await expect(dialog).toHaveCount(0);

  // Turned by 90 degrees, the height runs to the left of the corner.
  const center = (object) => ({
    x: object.left - (object.height * object.scaleY) / 2,
    y: object.top + (object.width * object.scaleX) / 2,
  });
  const book = await savedBook(page);
  const [before] = book.pages[0].json.objects;
  const width = before.width * before.scaleX;
  const height = before.height * before.scaleY;
  before.left += (width + height) / 2;
  before.top += (height - width) / 2;
  before.angle = 90;
  before.flipX = true;
  await page.getByTestId("import-file").setInputFiles({
    name: "flipped.drawit.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(book)),
  });
  await expect(page.getByText("Book added")).toBeVisible();

  const box = await canvas.boundingBox();
  await canvas.dblclick({ position: { x: box.width / 2, y: box.height / 2 } });
  const edit = page.getByRole("dialog", { name: "Edit figure" });
  await edit
    .getByRole("combobox", { name: "Figure", exact: true })
    .selectOption("cylinder");
  await button(edit, "Update figure").click();
  await expect(edit).toHaveCount(0);

  const [after] = (await savedBook(page)).pages[0].json.objects;
  expect(after.solid.shape).toBe("cylinder");
  expect(center(after).x).toBeCloseTo(center(before).x, 0);
  expect(center(after).y).toBeCloseTo(center(before).y, 0);
  expect(after).toMatchObject({ flipX: true, flipY: false, angle: 90 });
});

test("the slash menu opens the figure dialog", async ({ page }) => {
  const canvas = await openDrawing(page);
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + 200, box.y + 160);
  await page.keyboard.press("/");
  const menu = page.getByRole("dialog", { name: "Insert" });
  await menu.getByRole("combobox").fill("cylinder");
  await expect(menu.getByRole("option")).toHaveText(["Solid or surface"]);
  await menu.getByRole("combobox").press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Solid or surface" }),
  ).toBeVisible();
});

test("plots a function with its asymptote, keeps it editable and exports vectors", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await page.keyboard.press("/");
  const menu = page.getByRole("dialog", { name: "Insert" });
  await menu.getByRole("combobox").fill("courbe");
  await menu.getByRole("combobox").press("Enter");
  const dialog = page.getByRole("dialog", { name: "Function curve" });
  const preview = dialog.getByRole("img", { name: "Preview of the figure" });
  const lines = preview.locator('path[stroke-width="2.5"]');
  await expect(lines).toHaveCount(1);
  const formula = dialog.getByRole("textbox", { name: "y =" });
  await formula.fill("x + y");
  await expect(dialog.getByRole("status")).toHaveText("Unknown name “y”");
  await expect(button(dialog, "Insert figure")).toBeDisabled();
  await formula.fill("1/x");
  await expect(lines).toHaveCount(2);

  // A negative bound is typed one key at a time.
  const start = dialog.getByLabel("x from");
  await start.click();
  await start.press("Control+a");
  await start.pressSequentially("-2");
  await expect(start).toHaveValue("-2");
  await dialog.getByLabel("x to").fill("-3");
  await expect(dialog.getByRole("status")).toHaveText(
    "Each axis must start before it ends.",
  );
  await dialog.getByLabel("x to").fill("8");
  await button(dialog, "Insert figure").click();
  await expect(dialog).toHaveCount(0);

  await page.getByText("Saved on this device").waitFor();
  await page.reload();
  await button(page, "Resume drawing").click();
  const [curve] = (await savedBook(page)).pages[0].json.objects;
  expect(curve.solid).toMatchObject({
    shape: "curve",
    formula: "1/x",
    window: { xMin: -2, xMax: 8, yMin: -5, yMax: 5 },
  });

  await page.keyboard.press("v");
  const box = await canvas.boundingBox();
  await canvas.dblclick({ position: { x: box.width / 2, y: box.height / 2 } });
  const edit = page.getByRole("dialog", { name: "Edit figure" });
  await expect(edit.getByRole("textbox", { name: "y =" })).toHaveValue("1/x");
  await expect(edit.getByLabel("x from")).toHaveValue("-2");
  await button(edit, "Cancel").click();

  const pdf = await PDFDocument.load(
    await downloadDrawing(page, /^Book as PDF/),
  );
  const xObjects = pdf
    .getPage(0)
    .node.Resources()
    ?.lookup(PDFName.of("XObject"));
  expect(xObjects?.keys().length ?? 0).toBe(0);
});
