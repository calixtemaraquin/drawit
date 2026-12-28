import { expect, test } from "@playwright/test";
import {
  downloadDrawing,
  goHome,
  insert,
  openDrawing,
  resume,
  savedObjects,
} from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const bar = (page) => page.getByRole("toolbar", { name: "Selection" });
const picker = (page) =>
  page.getByRole("dialog", { name: "Link to a sheet or a book" });

// A book of two sheets, "Course notes" being the second one.
async function twoSheets(page) {
  const canvas = await openDrawing(page);
  await insert(page, "Course notes");
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await button(page, "Previous sheet").click();
  await expect(button(page, "Sheets 1 / 2")).toBeVisible();
  const { x, y } = await canvas.boundingBox();
  return [x + 200, y + 200];
}

test("@ in a text links to another sheet of the book", async ({ page }) => {
  const at = await twoSheets(page);
  await page.keyboard.press("t");
  await page.mouse.click(...at);
  await page.keyboard.type("See a@b.fr then @");
  await expect(picker(page)).toBeVisible();
  // The open sheet is no place to go to.
  await expect(picker(page).getByRole("option")).toHaveText(["Course notes"]);
  await page.keyboard.type("cour");
  await page.keyboard.press("Enter");
  await expect(picker(page)).toHaveCount(0);
  await page.keyboard.type("for the proof");
  await page.keyboard.press("Escape");

  await button(bar(page), "Open Course notes").click();
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await expect(page.locator("button.sheet-title")).toHaveText("Course notes");

  await button(page, "Previous sheet").click();
  await page.keyboard.press("v");
  await page.mouse.click(at[0] + 20, at[1] + 20);
  await expect(button(bar(page), "Open Course notes")).toBeVisible();
  const [text] = await savedObjects(page);
  expect(text.text).toBe("See a@b.fr then Course notes for the proof");
  expect(text.styles).toHaveLength(1);
  expect(text.styles[0]).toMatchObject({ start: 16, end: 28 });

  // Its target gone, the link says so and leaves the sheet open.
  await resume(page);
  await button(page, "Actions for Course notes").click();
  await button(page, "Delete sheet").click();
  await expect(button(page, "Actions for Course notes")).toHaveCount(0);
  // Coming back left the text selected: another click would edit it.
  await button(bar(page), "Open Course notes").click();
  await expect(
    page.getByText("This sheet or book is not there anymore."),
  ).toBeVisible();
});

test("the text goes on as typed when no link is picked", async ({ page }) => {
  const at = await twoSheets(page);
  await page.keyboard.press("t");
  await page.mouse.click(...at);
  await page.keyboard.type("Ask @");
  await expect(picker(page)).toBeVisible();
  await page.keyboard.type("prof");
  await page.keyboard.press("Escape");
  await expect(picker(page)).toHaveCount(0);
  await page.keyboard.type(" tomorrow");
  await page.keyboard.press("Escape");
  await expect(bar(page)).toBeVisible();
  await expect(bar(page).getByRole("button", { name: /^Open/ })).toHaveCount(0);
  const [text] = await savedObjects(page);
  expect(text.text).toBe("Ask @prof tomorrow");
});

test("the + menu links to another book", async ({ page }) => {
  await openDrawing(page);
  await goHome(page);
  await button(page, "New book").click();
  await page.getByRole("textbox", { name: "Book name" }).fill("Physics");
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText("Physics");
  await insert(page, "Link to a sheet or a book");
  await picker(page).getByRole("option", { name: "Untitled book" }).click();
  const place = await bar(page).boundingBox();
  const middle = [place.x + place.width / 2, place.y - 40];
  await expect(button(bar(page), "Open Untitled book")).toBeVisible();
  // In a PDF, the words of a link are words like the others.
  await insert(page, "Checkbox");
  await page.mouse.click(700, 500);
  const pdf = await downloadDrawing(page, /^Book as PDF/);
  const [sheet] = await page.evaluate(async (bytes) => {
    const { annotationPDFSummary } = await import("/tests/e2e/pdf-browser.mjs");
    return annotationPDFSummary(bytes);
  }, Array.from(pdf));
  expect(sheet.text).toContain("Untitled book");

  await page.keyboard.press("v");
  await page.keyboard.press("Escape");
  const { x, y, width, height } = await page
    .locator("canvas.upper-canvas")
    .boundingBox();
  await page.mouse.move(x + 5, y + 5);
  await page.mouse.down();
  await page.mouse.move(x + width - 5, y + height - 90, { steps: 5 });
  await page.mouse.up();
  // Several objects have no link of their own to follow.
  await expect(bar(page)).toBeVisible();
  await expect(bar(page).getByRole("button", { name: /^Open/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.click(...middle);
  await button(bar(page), "Open Untitled book").click();
  await expect(page.locator("button.book-title")).toHaveText("Untitled book");
});
