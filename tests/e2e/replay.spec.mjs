import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { openDrawing, pointer, downloadDrawing } from "./drawing.mjs";

async function stroke(canvas, y) {
  const mouse = { pointerType: "mouse" };
  await pointer(canvas, "pointerdown", 100, y, mouse);
  await pointer(canvas, "pointermove", 200, y + 10, mouse);
  await pointer(canvas, "pointerup", 300, y, mouse);
}

async function replay(page) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("button", { name: "Sheet replay and video" }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
}

test("records optional timing and replays without changing the canvas, history or stored project", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await stroke(canvas, 120);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Record drawing timing").uncheck();
  await page.getByRole("button", { name: "Close settings" }).click();
  await stroke(canvas, 180);
  const book = JSON.parse(await downloadDrawing(page, /Editable Drawit book/));
  const objects = book.pages[0].json.objects;
  expect(objects[0].timing.at).toBeGreaterThanOrEqual(0);
  expect(objects[0].timing.duration).toBeGreaterThan(0);
  expect(objects[0].timing.ink.points.at(-1)).toEqual({
    x: expect.any(Number),
    y: expect.any(Number),
    pressure: expect.any(Number),
  });
  expect(objects[1].timing).toBeUndefined();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.evaluate(() => {
    window.writes = 0;
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      ++window.writes;
      return original.apply(this, args);
    };
  });
  const image = () =>
    page
      .locator("canvas.lower-canvas")
      .first()
      .evaluate((c) => c.toDataURL());
  const before = await image();
  await replay(page);
  await page
    .getByRole("combobox", { name: "Speed", exact: true })
    .selectOption("0.5");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByLabel("Replay position").press("End");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await image()).toBe(before);
  expect(await page.evaluate(() => window.writes)).toBe(0);
  await page.keyboard.press("Control+z");
  const after = JSON.parse(await downloadDrawing(page, /Editable Drawit book/));
  expect(after.pages[0].json.objects).toEqual(objects.slice(0, 1));
});

test("exports a decodable 720p replay or reports an unavailable encoder", async ({
  page,
  browserName,
}) => {
  const canvas = await openDrawing(page);
  await stroke(canvas, 150);
  await replay(page);
  const button = page.getByRole("button", { name: "Export video" });
  if (await button.isDisabled()) {
    expect(browserName).toBe("webkit");
    await expect(
      page.getByRole("status").filter({ hasText: "unavailable" }),
    ).toBeVisible();
    return;
  }
  const result = Promise.race([
    page.waitForEvent("download").then((download) => ({ download })),
    page
      .getByRole("dialog")
      .locator("p[role=status]")
      .waitFor()
      .then(() => ({ error: true })),
  ]);
  await button.click();
  const { download, error } = await result;
  if (error) {
    expect(browserName).toBe("webkit");
    await expect(
      page.getByRole("dialog").locator("p[role=status]"),
    ).toContainText(/record|encoder/i);
    return;
  }
  if (browserName !== "webkit")
    expect(download.suggestedFilename()).toMatch(/\.webm$/);
  const data = await readFile(await download.path());
  expect(data.length).toBeGreaterThan(300);
  const size = await page.evaluate(
    async ({ bytes, mp4 }) => {
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], {
          type: mp4 ? "video/mp4" : "video/webm",
        }),
      );
      const video = document.createElement("video");
      try {
        await new Promise((resolve, reject) => {
          video.onloadeddata = resolve;
          video.onerror = () => reject(new Error(video.error?.message));
          video.src = url;
          video.load();
        });
        return [video.videoWidth, video.videoHeight];
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    { bytes: [...data], mp4: download.suggestedFilename().endsWith(".mp4") },
  );
  expect(size).toEqual([1280, 720]);
});

test("reveals a stroke over its document background by distance and seeks backwards", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await stroke(canvas, 100);
  const book = JSON.parse(await downloadDrawing(page, /Editable Drawit book/));
  const result = await page.evaluate(async (sheet) => {
    const { replayScene } = await import("/src/replayScene.ts");
    const object = sheet.json.objects[0];
    object.timing.at = 100;
    object.timing.duration = 2000;
    object.fill = "#000";
    const paper = document.createElement("canvas");
    paper.width = paper.height = 4;
    const ctx = paper.getContext("2d");
    ctx.fillStyle = "#fec";
    ctx.fillRect(0, 0, 4, 4);
    sheet.document = {
      src: paper.toDataURL(),
      filename: "paper.pdf",
      pageNumber: 1,
    };
    const scene = await replayScene(sheet, new AbortController().signal);
    try {
      scene.resize(sheet.width, sheet.height);
      return [0, 1100, 2100, 0].map((time) => {
        scene.draw(time);
        const pixels = scene.canvas
          .getContext()
          .getImageData(0, 0, sheet.width, sheet.height).data;
        let dark = 0;
        for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 128) dark++;
        return { dark, background: [...pixels.slice(0, 4)] };
      });
    } finally {
      await scene.canvas.dispose();
    }
  }, book.pages[0]);
  expect(result[0]).toEqual({ dark: 0, background: [255, 238, 204, 255] });
  expect(result[3]).toEqual(result[0]);
  expect(result[1].dark).toBeGreaterThan(0);
  expect(result[1].dark).toBeLessThan(result[2].dark * 0.8);
});
