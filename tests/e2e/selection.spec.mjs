import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openDrawing, pointer } from "./drawing.mjs";

export async function key(canvas, shortcut) {
  await canvas.focus();
  await canvas.page().keyboard.press(shortcut);
}

export async function sweep(
  canvas,
  points,
  options = { pointerType: "mouse" },
) {
  await pointer(canvas, "pointerdown", ...points[0], options);
  for (const point of points.slice(1))
    await pointer(canvas, "pointermove", ...point, options);
  await pointer(canvas, "pointerup", ...points.at(-1), options);
}

export async function rectangle(page, canvas, start, end) {
  await page.getByRole("button", { name: "Rectangle (R)" }).click();
  await sweep(canvas, [start, end]);
}

export async function downloadBook(page, format = /^Editable Drawit book/) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: format }).click();
  return readFile(await (await download).path());
}

export async function marks(page) {
  const book = JSON.parse(await downloadBook(page));
  return book.pages.find(({ id }) => id === book.activePage).json.objects;
}

test("Select can use a concave lasso and switch back to rectangle selection", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await rectangle(page, canvas, [105, 115], [155, 145]);
  await rectangle(page, canvas, [235, 115], [285, 145]);
  await rectangle(page, canvas, [235, 230], [285, 260]);
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await page.getByRole("button", { name: "Lasso", exact: true }).click();
  await page.getByRole("button", { name: "Hide tool settings" }).click();

  await sweep(canvas, [
    [80, 90],
    [310, 90],
    [310, 170],
    [190, 170],
    [190, 290],
    [80, 290],
    [80, 90],
  ]);
  await key(canvas, "Delete");
  expect((await marks(page)).map(({ left, top }) => [left, top])).toEqual([
    [235, 230],
  ]);
  await key(canvas, "Control+z");

  await page.getByRole("button", { name: "Show tool settings" }).click();
  await page
    .getByRole("group", { name: "Selection mode" })
    .getByRole("button", { name: "Rectangle", exact: true })
    .click();
  await page.getByRole("button", { name: "Hide tool settings" }).click();
  await sweep(canvas, [
    [80, 85],
    [170, 170],
  ]);
  await key(canvas, "Delete");
  expect((await marks(page)).map(({ left }) => left)).toEqual([235, 235]);
});
