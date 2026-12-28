import { expect, test } from "@playwright/test";
import {
  goHome,
  insert,
  openAtActualSize,
  openDrawing,
  resume,
  savedObjects,
} from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const bar = (page, name) => page.getByRole("toolbar", { name, exact: true });
const field = (scope, name) => scope.getByRole("spinbutton", { name });
// One centimetre of a sheet whose long side stands for the 29.7 cm of an A4.
const CM = 1600 / 29.7;

async function studio(page) {
  const canvas = await openAtActualSize(page);
  const { x, y } = await canvas.boundingBox();
  // The sheet starts in the corner of the canvas, at actual size.
  return (left, top) => [x + left, y + top];
}
async function middle(locator) {
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
}
async function stroke(page, ...points) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const point of points.slice(1))
    await page.mouse.move(...point, { steps: 8 });
  await page.mouse.up();
}
// Puts the zero, the right angle or the needle of an instrument at a point.
async function put(page, name, at, target) {
  const handle = button(page, "Move");
  const [x, y] = await middle(handle);
  const zero = await middle(page.locator(".geometry-zero"));
  await stroke(
    page,
    [x, y],
    [x + target[0] - zero[0], y + target[1] - zero[1]],
  );
  const [left, top] = await middle(page.locator(".geometry-zero"));
  expect(Math.hypot(left - target[0], top - target[1])).toBeLessThan(1.5);
}
const points = ({ path }) =>
  path.flatMap(([, ...values]) =>
    values.flatMap((value, index) =>
      index % 2 ? [] : [[value, values[index + 1]]],
    ),
  );

test("a stroke by the ruler is straight, and the ruler is not part of the sheet", async ({
  page,
}) => {
  const at = await studio(page);
  await insert(page, "Ruler");
  const ruler = bar(page, "Ruler");
  await expect(button(page, "Pencil (B)")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await put(page, "ruler", at, at(400, 600));
  await field(ruler, "Angle").fill("30");
  const slope = (length, off = 0) => {
    const turn = -Math.PI / 6;
    return at(
      400 + length * Math.cos(turn) - off * Math.sin(turn),
      600 + length * Math.sin(turn) + off * Math.cos(turn),
    );
  };
  // By a shaky hand, along the slope.
  await stroke(
    page,
    slope(100, -6),
    slope(200, 9),
    slope(300, -11),
    slope(500),
  );
  // Far from any edge, the hand is free.
  await stroke(page, at(500, 900), at(600, 860), at(700, 900));

  const [straight, free, ...others] = await savedObjects(page);
  expect(others).toEqual([]);
  const off = ([x, y]) =>
    Math.abs(
      (x - 400) * Math.sin(-Math.PI / 6) - (y - 600) * Math.cos(-Math.PI / 6),
    );
  expect(Math.max(...points(straight).map(off))).toBeLessThan(3);
  expect(straight.width).toBeGreaterThan(330);
  expect(free.height).toBeGreaterThan(25);

  await resume(page);
  // The wheel zooms the sheet, even over the instrument.
  await page.mouse.move(...(await middle(button(page, "Move"))));
  const zoom = page.locator(".zoom-value");
  const before = await zoom.textContent();
  await page.mouse.wheel(0, 240);
  await expect(zoom).not.toHaveText(before);
  await button(bar(page, "Ruler"), "Close").click();
  await expect(page.locator(".geometry")).toHaveCount(0);
});

test("draws measured shapes from the keyboard alone", async ({ page }) => {
  await studio(page);
  await insert(page, "Ruler");
  const ruler = bar(page, "Ruler");
  await button(page, "Move").focus();
  const zero = await middle(page.locator(".geometry-zero"));
  for (const key of ["ArrowRight", "ArrowRight", "Shift+ArrowDown"])
    await page.keyboard.press(key);
  const moved = await middle(page.locator(".geometry-zero"));
  expect(moved[0] - zero[0]).toBeCloseTo((2 * CM) / 10, 0);
  expect(moved[1] - zero[1]).toBeCloseTo(CM, 0);
  await button(page, "Turn").focus();
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(field(ruler, "Angle")).toHaveValue("14");
  await field(ruler, "Length").fill("7.5");
  await button(ruler, "Draw").press("Enter");

  await insert(page, "Compass");
  const compass = bar(page, "Compass");
  await expect(ruler).toHaveCount(0);
  await field(compass, "Radius").fill("3");
  await button(compass, "Draw").press("Enter");
  await insert(page, "Set square");
  await button(bar(page, "Set square"), "Draw").press("Enter");

  const [line, circle, angle, ...others] = await savedObjects(page);
  expect(others).toEqual([]);
  expect(line.type).toBe("Line");
  const [dx, dy] = [line.x2 - line.x1, line.y2 - line.y1];
  expect(Math.hypot(dx, dy)).toBeCloseTo(7.5 * CM, 1);
  expect((Math.atan2(Math.abs(dy), dx) * 180) / Math.PI).toBeCloseTo(14, 1);
  expect(circle.type).toBe("Ellipse");
  expect([circle.rx, circle.ry]).toEqual([
    expect.closeTo(3 * CM, 1),
    expect.closeTo(3 * CM, 1),
  ]);
  expect(angle.width).toBeCloseTo(12 * CM, 0);
  expect(angle.height).toBeCloseTo(7 * CM, 0);
});

test("the compass opens by its pencil and guides an arc", async ({ page }) => {
  const at = await studio(page);
  await insert(page, "Compass");
  await put(page, "compass", at, at(700, 600));
  const pencil = await middle(button(page, "Open"));
  await stroke(page, pencil, at(700 + 4 * CM, 600));
  await expect(field(bar(page, "Compass"), "Radius")).toHaveValue("4");
  // A quarter turn, cut across by a hurried hand.
  const radius = 4 * CM;
  await stroke(page, at(700, 600 - radius - 5), at(700 - radius - 5, 600));
  const [arc] = await savedObjects(page);
  const away = ([x, y]) => Math.abs(Math.hypot(x - 700, y - 600) - radius);
  expect(Math.max(...points(arc).map(away))).toBeLessThan(3);
  expect(arc.width).toBeCloseTo(radius, -1);
});

test("fits a phone, and leaves the sheet when the book is closed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await openDrawing(page);
  for (const [name, handles] of [
    ["Ruler", ["Move", "Turn"]],
    ["Set square", ["Move", "Turn"]],
    ["Compass", ["Move", "Open"]],
  ]) {
    await insert(page, name);
    const inside = [bar(page, name), ...handles.map((id) => button(page, id))];
    for (const item of inside) {
      const { x, width, height } = await item.boundingBox();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(390);
      expect(height).toBeGreaterThanOrEqual(36);
    }
  }
  await goHome(page);
  await expect(bar(page, "Compass")).toBeHidden();
});
