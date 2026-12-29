import { expect, test } from "@playwright/test";
import { openDrawing, resume } from "./drawing.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: true });
// The three measures of WCAG 1.4.12, for one pixel of text.
const spacing = (locator) =>
  locator.evaluate((node) => {
    const style = getComputedStyle(node);
    return ["lineHeight", "letterSpacing", "wordSpacing"].map(
      (name) =>
        Math.round(
          (100 * parseFloat(style[name])) / parseFloat(style.fontSize),
        ) / 100,
    );
  });

test("the texts of the interface spread out, those of the sheet do not, and it is remembered", async ({
  page,
}) => {
  await openDrawing(page);
  await page.keyboard.press("Shift+T");
  await page.getByRole("spinbutton", { name: "Rows" }).press("Enter");
  const cell = page.getByRole("textbox", { name: "Row 1, column 1" });
  const typed = async () => {
    await page.keyboard.press("c");
    await cell.fill("Same place");
    const { width, height } = await cell.boundingBox();
    const look = await cell.evaluate((node) => {
      const { lineHeight, letterSpacing, wordSpacing } = getComputedStyle(node);
      return [lineHeight, letterSpacing, wordSpacing];
    });
    await cell.press("Escape");
    return [width, height, ...look];
  };
  const before = await typed();

  const settings = button(page, "Settings");
  const wider = page.getByRole("checkbox", { name: "Wider text spacing" });
  await settings.click();
  await wider.check();
  await page.keyboard.press("Escape");
  for (const text of [settings, page.locator(".zoom-value")])
    expect(await spacing(text)).toEqual([1.5, 0.12, 0.16]);
  expect(await typed()).toEqual(before);

  await page.reload();
  await resume(page);
  expect(await spacing(settings)).toEqual([1.5, 0.12, 0.16]);
  await settings.click();
  await wider.uncheck();
  await expect(settings).toHaveCSS("letter-spacing", "normal");
});
