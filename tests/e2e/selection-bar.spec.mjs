import { expect, test } from "@playwright/test";
import {
  openAtActualSize,
  openDrawing,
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

// Places are given on the sheet, which starts at the corner of the canvas.
async function studio(page) {
  const canvas = await openAtActualSize(page);
  const { x, y } = await canvas.boundingBox();
  const at = (left, top) => [x + left, y + top];
  return {
    at,
    async rectangle(left, top, width, height) {
      await page.keyboard.press("r");
      await drag(page, at(left, top), at(left + width, top + height));
    },
  };
}

const boxes = async (page) => {
  const objects = await savedObjects(page);
  await resume(page);
  return objects.map(({ left, top }) => [Math.round(left), Math.round(top)]);
};

test("a small bar under the selection colors, duplicates, orders and deletes", async ({
  page,
}) => {
  const { at, rectangle } = await studio(page);
  await expect(bar(page)).toHaveCount(0);
  await rectangle(400, 300, 200, 100);
  await expect(bar(page)).toBeVisible();
  const place = await bar(page).boundingBox();
  expect(place.y).toBeGreaterThan(at(0, 400)[1] + 10);
  expect(place.y).toBeLessThan(at(0, 440)[1]);
  expect(place.x + place.width / 2).toBeCloseTo(at(500, 0)[0], -1);

  await button(bar(page), "Color").click();
  await button(bar(page), "Color #4f9978").click();
  await button(bar(page), "Duplicate selection").click();
  await expect
    .poll(async () => (await bar(page).boundingBox()).y)
    .toBeGreaterThan(place.y + 8);
  await button(bar(page), "Send selection backward").click();
  await button(bar(page), "Delete selection").click();
  await expect(bar(page)).toHaveCount(0);
  const objects = await savedObjects(page);
  expect(objects).toHaveLength(1);
  // The copy went behind, then away: the first one is left, in green.
  expect(objects[0]).toMatchObject({ left: 400, top: 300, stroke: "#4f9978" });
});

test("the bar steps aside while an object moves or a text is typed", async ({
  page,
}) => {
  const { at, rectangle } = await studio(page);
  await rectangle(400, 300, 200, 100);
  await page.mouse.move(...at(400, 350));
  await page.mouse.down();
  await page.mouse.move(...at(500, 450), { steps: 5 });
  await expect(bar(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(bar(page)).toBeVisible();
  // An object at the bottom of the screen gets its bar above.
  const frame = await page.locator(".sheet-surface").boundingBox();
  await drag(page, at(500, 450), [at(500, 0)[0], frame.y + frame.height - 90]);
  const { y, height } = await bar(page).boundingBox();
  expect(y + height).toBeLessThan(frame.y + frame.height - 90);

  await page.keyboard.press("t");
  await page.mouse.click(...at(900, 300));
  await expect(bar(page)).toHaveCount(0);
  await page.keyboard.type("Title");
  await page.keyboard.press("Escape");
  await expect(bar(page)).toBeVisible();
});

test("a text whose color changes while it is typed stays in place", async ({
  page,
}) => {
  const { at } = await studio(page);
  await page.keyboard.press("t");
  await page.mouse.click(...at(400, 300));
  await page.keyboard.type("Some long title");
  await button(page, "Show tool settings").click();
  await button(page, "Color #4f9978").click();
  await button(page, "Hide tool settings").click();
  await drag(page, at(420, 320), at(520, 320));
  await page.keyboard.press("Escape");
  const [text] = await savedObjects(page);
  expect(text).toMatchObject({ left: 400, top: 300, fill: "#4f9978" });
});

test("several objects line up together, a single one lines up with the sheet", async ({
  page,
}) => {
  const { at, rectangle } = await studio(page);
  await rectangle(400, 300, 200, 100);
  await rectangle(500, 500, 100, 50);
  await drag(page, at(300, 250), at(700, 650));
  await button(bar(page), "Move and align").click();
  await button(bar(page), "Align left").click();
  expect(await boxes(page)).toEqual([
    [400, 300],
    [400, 500],
  ]);
  await page.keyboard.press("Control+z");
  expect(await boxes(page)).toEqual([
    [400, 300],
    [500, 500],
  ]);

  await page.keyboard.press("v");
  await page.mouse.click(...at(400, 350));
  await button(bar(page), "Move and align").click();
  await button(bar(page), "Center horizontally").click();
  // The sheet is 1600 wide and the frame of the rectangle 3 wide.
  const [[left]] = await boxes(page);
  expect(left).toBeGreaterThan(690);
  expect(left).toBeLessThan(710);
});

test("a locked object stays in place until it is unlocked", async ({
  page,
}) => {
  const { at, rectangle } = await studio(page);
  await rectangle(400, 300, 400, 300);
  await button(bar(page), "Lock").click();
  await expect(bar(page).getByRole("button")).toHaveCount(1);
  await page.keyboard.press("Delete");
  await drag(page, at(400, 400), at(450, 500));
  await rectangle(500, 400, 100, 50);
  // A drag that starts on the locked object selects what is in front of it.
  await page.keyboard.press("v");
  await drag(page, at(400, 380), at(700, 500));
  await button(bar(page), "Delete selection").click();
  await page.keyboard.press("e");
  await drag(page, at(380, 400), at(420, 400));
  let objects = await savedObjects(page);
  expect(objects).toHaveLength(1);
  expect(objects[0]).toMatchObject({ left: 400, top: 300, locked: true });
  expect(objects[0].clipPath).toBeUndefined();

  await page.reload();
  await resume(page);
  await page.keyboard.press("v");
  const zoomed = page.locator("canvas.upper-canvas");
  const { x, y, width } = await zoomed.boundingBox();
  // Reloaded, the sheet is back in the middle, 32 px from the top.
  const spot = [x + (width - 1600) / 2 + 400, y + 32 + 400];
  await page.mouse.click(...spot);
  await button(bar(page), "Unlock").click();
  await expect(button(bar(page), "Lock")).toBeVisible();
  await drag(page, spot, [spot[0] + 100, spot[1]]);
  objects = await savedObjects(page);
  expect(objects[0].left).toBeGreaterThan(480);
  expect(objects[0].locked).toBeFalsy();
});

test("on a phone the bar fits the screen with targets for a finger", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const canvas = await openDrawing(page);
  await page.keyboard.press("r");
  const { x, y } = await canvas.boundingBox();
  await drag(page, [x + 10, y + 100], [x + 60, y + 150]);
  const place = await bar(page).boundingBox();
  expect(place.x).toBeGreaterThanOrEqual(0);
  expect(place.x + place.width).toBeLessThanOrEqual(360);
  for (const item of await bar(page).getByRole("button").all()) {
    const { width, height } = await item.boundingBox();
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(40);
  }
  await button(bar(page), "Color").click();
  const colors = await bar(page)
    .getByRole("group", { name: "Color" })
    .boundingBox();
  expect(colors.x).toBeGreaterThanOrEqual(0);
  expect(colors.x + colors.width).toBeLessThanOrEqual(360);
});
