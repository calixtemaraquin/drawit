import { expect, test } from "@playwright/test";
import {
  downloadDrawing,
  openAtActualSize,
  openDrawing,
  renderPdfFirstPage,
} from "./drawing.mjs";

const surface = (page) => page.locator(".sheet-surface");
const alignmentSettings = (page) =>
  page.getByRole("button", { name: "Alignment settings", exact: true });
const alignmentDialog = (page) =>
  page.getByRole("dialog", { name: "Alignment settings" });
const toggleGrid = (page) => page.getByRole("button", { name: "Toggle grid" });
const closeSettings = (page) =>
  page.getByRole("button", { name: "Close alignment settings" }).click();
const sheetGuides = (page) => page.locator(".alignment-overlay > .sheet-guide");
const book = async (page) =>
  JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
const drag = async (page, canvas, [x, y], [toX, toY], check) => {
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + x, bounds.y + y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + toX, bounds.y + toY, { steps: 5 });
  if (check) await check();
  await page.mouse.up();
};

test("grid display stays separate from snapping shapes, lines, arrows, stamps and dragged objects", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  await alignmentSettings(page).click();
  await alignmentDialog(page).getByLabel("Grid spacing (px)").fill("40");
  await alignmentDialog(page).getByLabel("Snap to grid").check();
  await alignmentDialog(page).getByLabel("Smart alignment guides").uncheck();
  await closeSettings(page);
  await toggleGrid(page).click();
  await expect(surface(page)).toHaveCSS("background-size", "40px 40px");
  const gridOffset = await surface(page).evaluate((node) => {
    const style = getComputedStyle(node, "::after");
    return [style.left, style.top];
  });
  expect(gridOffset).toEqual(["-20px", "-20px"]);
  await toggleGrid(page).click();
  await expect(surface(page)).not.toHaveClass(/paper-grid/);

  await page.keyboard.press("r");
  await drag(page, canvas, [93, 88], [217, 142]);
  await drag(page, canvas, [110, 105], [147, 141]);
  await page.keyboard.press("o");
  await drag(page, canvas, [291, 90], [372, 151]);
  await page.keyboard.press("l");
  await drag(page, canvas, [105, 230], [209, 231]);
  await page.keyboard.press("a");
  await drag(page, canvas, [258, 290], [353, 315]);

  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Search commands" });
  await search.fill("stamp");
  await search.press("Enter");
  await canvas.click({ position: { x: 470, y: 339 } });

  await alignmentSettings(page).click();
  await alignmentDialog(page).getByLabel("Snap to grid").uncheck();
  await closeSettings(page);
  await toggleGrid(page).click();
  await page.keyboard.press("r");
  await drag(page, canvas, [496, 76], [550, 134]);

  const [rectangle, ellipse, line, arrow, stamp, free] = (await book(page))
    .pages[0].json.objects;
  expect(rectangle).toMatchObject({
    left: 120,
    top: 120,
    width: 120,
    height: 80,
  });
  expect(ellipse).toMatchObject({ left: 280, top: 80, rx: 40, ry: 40 });
  expect(line.annotationKind).toBe("line");
  expect(line.left + line.objects[0].strokeWidth / 2).toBeCloseTo(120);
  expect(line.top + line.objects[0].strokeWidth / 2).toBeCloseTo(240);
  expect(arrow.annotationKind).toBe("arrow");
  expect(arrow.left + arrow.objects[0].strokeWidth / 2).toBeCloseTo(240);
  expect(stamp).toMatchObject({ annotationKind: "stamp", left: 480, top: 320 });
  expect(free).toMatchObject({ left: 496, top: 76, width: 54, height: 58 });
});

test("shows a smart guide while dragging within six screen pixels and records one move", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  await page.keyboard.press("r");
  await drag(page, canvas, [100, 100], [200, 150]);
  await page.keyboard.press("r");
  await drag(page, canvas, [360, 250], [420, 330]);

  const guide = page.locator('.alignment-live[data-axis="y"]');
  await drag(page, canvas, [390, 251], [410, 119], async () => {
    await expect(guide).toBeHidden();
  });
  await page.keyboard.press("Control+z");
  await drag(page, canvas, [390, 251], [410, 105], async () => {
    await expect(guide).toBeVisible();
    await expect(guide).toHaveCSS("top", "100px");
  });
  await expect(guide).toBeHidden();
  expect((await book(page)).pages[0].json.objects[1]).toMatchObject({
    left: 380,
    top: 100,
  });
  await page.keyboard.press("Control+z");
  expect((await book(page)).pages[0].json.objects[1]).toMatchObject({
    left: 360,
    top: 250,
  });
});

test("rulers track zoom, guides remain per sheet after reload and PNG and PDF exclude them", async ({
  page,
}) => {
  test.setTimeout(60000);
  const canvas = await openAtActualSize(page);
  await page.keyboard.press("r");
  await drag(page, canvas, [90, 80], [150, 125]);
  const beforePng = await downloadDrawing(page, "Current sheet as PNG");
  const beforePdf = await downloadDrawing(page, /^Book as PDF/);

  await alignmentSettings(page).click();
  await alignmentDialog(page).getByLabel("Show rulers").check();
  await closeSettings(page);
  const horizontal = page.getByRole("group", { name: "Horizontal ruler (px)" });
  const vertical = page.getByRole("group", { name: "Vertical ruler (px)" });
  await expect(horizontal).toBeVisible();
  await expect(vertical).toBeVisible();
  const tick = horizontal.locator('.ruler-tick[data-value="200"]');
  await expect(tick).toHaveCSS("left", "200px");

  await drag(page, canvas, [270, 11], [270, 200], async () => {
    await expect(page.locator(".guide-preview")).toBeVisible();
  });
  await drag(page, canvas, [11, 280], [160, 280]);
  await expect(sheetGuides(page)).toHaveCount(2);
  const horizontalGuide = surface(page).locator('.sheet-guide[data-axis="y"]');
  await expect(horizontalGuide).toHaveCSS("top", "200px");
  await expect(surface(page).locator('.sheet-guide[data-axis="x"]')).toHaveCSS(
    "left",
    "160px",
  );

  const handle = await page
    .getByRole("button", { name: "Move horizontal guide at 200 px" })
    .boundingBox();
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2 + 20,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect(horizontalGuide).toHaveAttribute("data-value", "220");

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(tick).not.toHaveCSS("left", "200px");
  await expect(horizontalGuide).not.toHaveCSS("top", "220px");
  const portable = await book(page);
  expect(portable.pages[0].guides).toEqual([
    { axis: "x", value: 160 },
    { axis: "y", value: 220 },
  ]);
  expect(portable.pages[0].json.objects).toHaveLength(1);
  for (const object of portable.pages[0].json.objects)
    expect(JSON.stringify(object)).not.toContain("guide");
  await toggleGrid(page).click();
  expect(await downloadDrawing(page, "Current sheet as PNG")).toEqual(
    beforePng,
  );
  const afterPdf = await downloadDrawing(page, /^Book as PDF/);
  expect(await renderPdfFirstPage(page, afterPdf)).toEqual(
    await renderPdfFirstPage(page, beforePdf),
  );

  await page.keyboard.press("Control+Enter");
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  await expect(sheetGuides(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Previous sheet" }).click();
  await expect(sheetGuides(page)).toHaveCount(2);
  await page.getByText("Saved on this device").waitFor();
  await openDrawing(page);
  await expect(sheetGuides(page)).toHaveCount(2);
  await page
    .getByRole("button", { name: "Move vertical guide at 160 px" })
    .press("Delete");
  await expect(sheetGuides(page)).toHaveCount(1);
  await alignmentSettings(page).click();
  await alignmentDialog(page)
    .getByRole("button", { name: "Remove horizontal guide at 220 px" })
    .click();
  await closeSettings(page);
  await expect(sheetGuides(page)).toHaveCount(0);
});
