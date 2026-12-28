import { expect, test } from "@playwright/test";
import {
  insert,
  openAtActualSize,
  pointer,
  resume,
  savedObjects,
} from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const bar = (page) => page.getByRole("toolbar", { name: "Selection" });

async function drag(page, from, to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
}

// Whether each answer of the sheet is hidden, in the order they were covered.
const hidden = async (page) => {
  const objects = await savedObjects(page);
  await resume(page);
  return objects
    .filter(({ annotationKind }) => annotationKind === "mask")
    .map(({ objects: [, cover] }) => cover.visible !== false);
};

async function studio(page) {
  const canvas = await openAtActualSize(page);
  const { x, y } = await canvas.boundingBox();
  return { canvas, at: (left, top) => [x + left, y + top] };
}

test("covers an answer, shows it on a tap and hides it again", async ({
  page,
}) => {
  const { canvas, at } = await studio(page);
  const color = ([x, y]) =>
    canvas.evaluate(
      (node, [x, y]) => {
        const sheet = node.parentElement.querySelector(".lower-canvas");
        const { left, top, width } = sheet.getBoundingClientRect();
        const scale = sheet.width / width;
        return [
          ...sheet
            .getContext("2d")
            .getImageData((x - left) * scale, (y - top) * scale, 1, 1).data,
        ].slice(0, 3);
      },
      [x, y],
    );
  await page.keyboard.press("r");
  await drag(page, at(450, 300), at(500, 400));
  const ink = at(500, 350);
  // Safari can take a moment to paint the line; until then nothing is there.
  await expect.poll(() => color(ink)).not.toEqual([0, 0, 0]);
  const answer = await color(ink);

  await insert(page, "Hide an answer");
  await drag(page, at(400, 280), at(700, 420));
  await expect(bar(page)).toBeVisible();
  await expect(button(page, "Select (V)")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect.poll(() => color(ink)).not.toEqual(answer);
  expect(await hidden(page)).toEqual([true]);

  await page.mouse.click(...at(600, 350));
  await expect.poll(() => color(ink)).toEqual(answer);
  // Reading the answer matters more than changing its cover.
  await expect(bar(page)).toHaveCount(0);
  expect(await hidden(page)).toEqual([false]);
  await page.keyboard.press("v");
  await page.mouse.click(...at(600, 350));
  expect(await hidden(page)).toEqual([true]);
  await page.keyboard.press("Control+z");
  expect(await hidden(page)).toEqual([false]);

  // Moved, it is still an object like the others.
  await page.keyboard.press("v");
  await drag(page, at(600, 350), at(640, 380));
  await expect(bar(page)).toBeVisible();
  expect(await hidden(page)).toEqual([false]);
});

test("hides and shows all the answers of a sheet, a locked one too", async ({
  page,
}) => {
  const { at } = await studio(page);
  await page.getByRole("button", { name: /^Insert menu/ }).click();
  const menu = page.getByRole("dialog", { name: "Insert" });
  await expect(menu.getByRole("option", { name: /all answers/ })).toHaveCount(
    0,
  );
  await menu.getByRole("option", { name: "Hide an answer" }).click();
  // A tap is enough: the cover gets a size of its own.
  await page.mouse.click(...at(500, 300));
  await button(bar(page), "Lock").click();
  await insert(page, "Hide an answer");
  await drag(page, at(400, 500), at(700, 560));
  expect(await hidden(page)).toEqual([true, true]);

  await insert(page, "Show all answers");
  expect(await hidden(page)).toEqual([false, false]);
  await page.keyboard.press("v");
  await page.mouse.click(...at(500, 300));
  expect(await hidden(page)).toEqual([true, false]);
  await insert(page, "Hide all answers");
  expect(await hidden(page)).toEqual([true, true]);
  await page.keyboard.press("Control+z");
  expect(await hidden(page)).toEqual([true, false]);
});

test("a finger shows an answer too", async ({ page }) => {
  const { canvas } = await studio(page);
  await insert(page, "Hide an answer");
  await pointer(canvas, "pointerdown", 400, 300);
  await pointer(canvas, "pointermove", 500, 350);
  await pointer(canvas, "pointermove", 600, 380);
  await pointer(canvas, "pointerup", 600, 380);
  expect(await hidden(page)).toEqual([true]);
  await page.keyboard.press("v");
  await pointer(canvas, "pointerdown", 500, 340);
  await pointer(canvas, "pointerup", 500, 340);
  expect(await hidden(page)).toEqual([false]);
});
