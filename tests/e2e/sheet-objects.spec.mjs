import { expect, test } from "@playwright/test";
import { audit } from "./audit.mjs";
import {
  confirmPdfPages,
  insert,
  openAtActualSize,
  openDrawing,
  savedObjects,
} from "./drawing.mjs";
import { exerciseFixture } from "./pdf-fixture.mjs";

const list = (page) =>
  page.getByRole("region", { name: "Objects on this sheet" });
const rows = (page) => list(page).getByRole("button");
const chosen = (page) =>
  list(page).getByRole("button", { pressed: true }).allTextContents();

async function write(page, text, x, y) {
  await page.keyboard.press("t");
  await page.locator("canvas.upper-canvas").click({ position: { x, y } });
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
}
async function run(page, command) {
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Search commands" });
  await search.fill(command);
  await search.press("Enter");
}
const names = async (page) =>
  (await savedObjects(page)).map(({ text }) => text).sort();

test("objects are read in order, selected, and deleted with the keyboard alone", async ({
  page,
}) => {
  await openAtActualSize(page);
  await write(page, "Third", 300, 700);
  await write(page, "First", 300, 200);
  await write(page, "Second", 300, 450);
  await expect(rows(page)).toHaveText([
    "Text First",
    "Text Second",
    "Text Third",
  ]);
  // It is there for a screen reader, but takes no room until it is used.
  const hidden = await list(page).boundingBox();
  expect([hidden.width, hidden.height]).toEqual([1, 1]);

  await run(page, "Show the objects of the sheet");
  await expect(rows(page).nth(0)).toBeFocused();
  expect((await list(page).boundingBox()).width).toBeGreaterThan(200);
  await audit(page);
  await page.keyboard.press("End");
  await expect(rows(page).nth(2)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(rows(page).nth(1)).toBeFocused();
  expect(await chosen(page)).toEqual(["Text Second"]);

  // One more joins the selection, or leaves it, with Shift.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+Enter");
  expect(await chosen(page)).toEqual(["Text Second", "Text Third"]);
  await page.keyboard.press("Shift+Enter");
  expect(await chosen(page)).toEqual(["Text Second"]);

  // Deleting goes on to the next one, and Tab to the actions of the object.
  await page.keyboard.press("Delete");
  await expect(rows(page)).toHaveText(["Text First", "Text Third"]);
  await expect(rows(page).nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("toolbar", { name: "Selection" }).locator(":focus"),
  ).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Delete");
  await expect.poll(() => names(page)).toEqual(["First"]);
});

test("the list stays closed once a click has left it", async ({ page }) => {
  await openAtActualSize(page);
  await write(page, "One", 300, 300);
  await write(page, "Two", 300, 500);
  await run(page, "Show the objects of the sheet");
  await expect(rows(page).nth(0)).toBeFocused();
  await page.locator(".save-status").click();
  // What was typed goes first, then the text itself.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect(rows(page)).toHaveText(["Text One"]);
  expect((await list(page).boundingBox()).width).toBe(1);
});

test("the list leaves the focus on the sheet when nothing is left", async ({
  page,
}) => {
  await openAtActualSize(page);
  await write(page, "Alone", 300, 300);
  await run(page, "Show the objects of the sheet");
  await expect(rows(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Delete");
  await expect(list(page)).toHaveCount(0);
  await expect(page.locator("canvas.upper-canvas")).toBeFocused();
});

test("the text of a PDF is there to read, without the answers still hidden", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "TD.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await exerciseFixture()),
  });
  await page.getByRole("tab", { name: "Pages 2" }).click();
  await confirmPdfPages(page);
  await expect(list(page)).toContainText("Exercice 1");
  await page.keyboard.press("Escape");
  await insert(page, "Hide an answer");
  const { x, y, width, height } = await page
    .locator(".document-boundary")
    .boundingBox();
  await page.mouse.move(x + 2, y + 2);
  await page.mouse.down();
  await page.mouse.move(x + width - 2, y + height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(rows(page)).toHaveText(["Hidden answer covered"]);
  await expect(list(page)).not.toContainText("Exercice 1");

  // On a phone, what is selected stays in sight below the list.
  await run(page, "Show the objects of the sheet");
  await expect(rows(page)).toBeFocused();
  const panel = await list(page).boundingBox();
  const sheet = await page.locator(".workspace").boundingBox();
  expect(panel.y + panel.height).toBeLessThan(sheet.y + sheet.height / 2);
  await audit(page);
});
