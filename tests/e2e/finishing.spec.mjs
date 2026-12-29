import { expect, test } from "@playwright/test";
import {
  downloadDrawing,
  goHome,
  more,
  openDrawing,
  pointer,
  resume,
} from "./drawing.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const dimensions = async (page) => {
  const bytes = await downloadDrawing(page, /^Editable Drawit book/);
  return JSON.parse(bytes).pages.map(({ id, width, height }) => ({
    id,
    width,
    height,
  }));
};

test("starts at 50 percent or more on a phone and preserves the sizes of existing sheets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await openDrawing(page);
  const existing = await dimensions(page);
  expect(existing[0]).toMatchObject({ width: 1600, height: 1000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await resume(page);
  const zoom = page.locator(".zoom-value");
  await expect.poll(async () => parseInt(await zoom.innerText(), 10)).toBe(50);
  // A sheet wider than the phone opens on the start of its lines.
  await more(page, "Toggle grid");
  await expect(page.locator(".paper-grid")).toHaveAttribute(
    "style",
    /background-position: 8px \d/,
  );
  // Keyboard shortcuts are no help on a phone.
  await expect(page.getByText("Start with an exercise")).toBeVisible();
  await expect(page.getByLabel("Drawing shortcuts")).toBeHidden();
  const newSheet = async () => {
    await button(page, "Show sidebar").click();
    await button(page, "New sheet").click();
  };
  await newSheet();
  await expect(button(page, "Sheets 2 / 2")).toBeEnabled();
  const portrait = (await dimensions(page))[1];
  expect(portrait).toMatchObject({ width: 1000, height: 1600 });
  await expect.poll(async () => parseInt(await zoom.innerText(), 10)).toBe(50);
  await button(page, "More options").click();
  await page.getByLabel("New sheet size").selectOption("a4");
  await page.keyboard.press("Escape");
  await newSheet();
  await expect(button(page, "Sheets 3 / 3")).toBeEnabled();
  const sheets = await dimensions(page);
  expect(sheets.slice(0, 2)).toEqual([...existing, portrait]);
  expect(sheets[2]).toMatchObject({ width: 595, height: 842 });
  await expect
    .poll(async () => parseInt(await zoom.innerText(), 10))
    .toBeGreaterThan(50);
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await resume(page);
  expect(await dimensions(page)).toEqual(sheets);
});

test("renames on Enter, cancels on Escape and numbers unnamed books", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDrawing(page);
  const title = page.locator("button.book-title");
  await expect(title).toHaveText("Untitled book");

  async function createUnnamedBook() {
    await goHome(page);
    await button(page, "New book").click();
    await button(page, "Create book").click();
    await expect(title).toBeEnabled();
  }

  await createUnnamedBook();
  await expect(title).toHaveText("Untitled book 2");
  expect(
    await title.evaluate((button) => button.scrollWidth <= button.clientWidth),
  ).toBe(true);
  await createUnnamedBook();
  await expect(title).toHaveText("Untitled book 3");

  await title.click();
  const input = page.getByRole("textbox", { name: "Book name" });
  await input.fill("Cancelled name");
  await input.press("Escape");
  await expect(title).toHaveText("Untitled book 3");
  await title.click();
  await input.fill("  Field notebook  ");
  await input.press("Enter");
  await expect(title).toHaveText("Field notebook");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await expect(button(page, "Open Untitled book 2")).toBeVisible();
  await button(page, "Open Field notebook").click();
  await expect(title).toHaveText("Field notebook");
});

test("library shows the last edited sheet and keeps its modification date when browsing", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-24T12:00:00Z"));
  const canvas = await openDrawing(page);
  await canvas.press("Control+Enter");
  await expect(button(page, "Sheets 2 / 2")).toBeEnabled();
  await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
  await pointer(canvas, "pointerdown", 270, 170);
  await pointer(canvas, "pointermove", 320, 200);
  await pointer(canvas, "pointerup", 375, 235);
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-11-26T12:00:00Z"));
  await button(page, "Previous sheet").click();
  await expect(button(page, "Sheets 1 / 2")).toBeEnabled();
  await goHome(page);

  async function checkCover() {
    const pick = button(page, "Open Untitled book");
    const picture = pick.getByRole("img", { name: "Preview of Sheet 2" });
    await expect(picture).toBeVisible();
    // A second sheet peeks out behind the picture when the book has several.
    await expect(pick.locator(".cover-sheet")).toHaveAttribute(
      "data-stack",
      "true",
    );
    await expect(pick.locator("..").locator("time")).toHaveAttribute(
      "datetime",
      "2026-11-25T12:00:00.000Z",
    );
  }

  await checkCover();
  await page.reload();
  await checkCover();
  await button(page, "New book").click();
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText("Untitled book 2");
  await goHome(page);
  await checkCover();
});
