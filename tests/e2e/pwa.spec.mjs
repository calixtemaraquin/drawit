import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { pointer, savedObjects } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";
import metadata from "../../package.json" with { type: "json" };

const server = "http://127.0.0.1:5211";
const scope = () => `${server}/${randomUUID()}/`;
const resume = (page) => page.locator(".book-pick").first();
const release = (page) => page.locator('meta[name="drawit-test-release"]');
async function renameBook(page, value) {
  await page.locator("button.book-title").click();
  const name = page.getByRole("textbox", { name: "Book name" });
  await name.fill(value);
  await name.press("Enter");
}

const controlled = (page) =>
  expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);

test("installs the production app and imports a PDF, draws and saves after an offline reload", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const url = scope();
  await page.goto(url);
  await controlled(page);
  const staticFiles = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0]);
    return (await cache.keys()).map((request) =>
      new URL(request.url).pathname.split("/").at(-1),
    );
  });
  expect(staticFiles).toEqual(
    expect.arrayContaining([
      "index.html",
      "manifest.webmanifest",
      "icon-192.png",
      "icon-512.png",
      "icon-maskable.png",
      "LiberationSans-Regular.ttf",
    ]),
  );
  expect(staticFiles.some((file) => file.startsWith("pdf.worker.min-"))).toBe(
    true,
  );
  // The presentation page is for those who do not have Drawit yet.
  expect(staticFiles.filter((file) => /^(site|fr|en)-/.test(file))).toEqual([]);
  expect((await request.post(`${url}disconnect`)).ok()).toBe(true);
  await page.reload();
  await resume(page).click();
  await page.getByTestId("import-file").setInputFiles({
    name: "offline.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(1)),
  });
  await expect(page.getByText("Added 1 PDF sheet.")).toBeVisible();
  const canvas = page.locator("canvas.upper-canvas");
  await pointer(canvas, "pointerdown", 280, 150);
  await pointer(canvas, "pointermove", 320, 180);
  await pointer(canvas, "pointerup", 350, 200);
  expect(await savedObjects(page)).toHaveLength(1);
  await page.reload();
  await resume(page).click();
  await expect(page.locator("button.sheet-title")).toContainText("offline · 1");
  expect(await savedObjects(page)).toHaveLength(1);
  const cacheEnd = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0]);
    return (await cache.keys()).length;
  });
  expect(cacheEnd).toBe(staticFiles.length);
});

test("offers a waiting update, keeps a drawing and export active, and reloads only on request", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const url = scope();
  await page.goto(url);
  await controlled(page);
  await resume(page).click();
  expect((await request.post(`${url}advance-release`)).ok()).toBe(true);
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });
  const reload = page.getByRole("button", { name: "Reload", exact: true });
  await expect(
    page.getByRole("status").filter({ hasText: "Update available" }),
  ).toBeVisible();
  await expect(release(page)).toHaveAttribute("content", "1");
  const canvas = page.locator("canvas.upper-canvas");
  await pointer(canvas, "pointerdown", 250, 150);
  await pointer(canvas, "pointermove", 300, 180);
  await reload.evaluate((button) => button.click());
  await expect(
    page.getByText("Finish the current action before reloading."),
  ).toBeVisible();
  await expect(release(page)).toHaveAttribute("content", "1");
  await pointer(canvas, "pointerup", 330, 190);

  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      window.finishPng = () => original.apply(this, args);
    };
  });
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page
    .getByRole("button", { name: "Current sheet as PNG", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => typeof window.finishPng))
    .toBe("function");
  await reload.evaluate((button) => button.click());
  await expect(release(page)).toHaveAttribute("content", "1");
  const pending = page.waitForEvent("download");
  await page.evaluate(() => window.finishPng());
  await pending;
  await reload.click();
  await expect(release(page)).toHaveAttribute("content", "2");
  await expect(reload).toHaveCount(0);
  await resume(page).click();
  expect(await savedObjects(page)).toHaveLength(1);
});

test("requests persistence on a save once and reports storage and the app version", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let persisted = false;
    window.persistenceRequests = 0;
    Object.defineProperty(navigator, "storage", {
      value: {
        persist: async () => {
          window.persistenceRequests++;
          persisted = true;
          return true;
        },
        persisted: async () => persisted,
        estimate: async () => ({ usage: 2048, quota: 4096 }),
      },
    });
  });
  await page.goto(scope());
  await resume(page).click();
  await renameBook(page, "Saved");
  await expect
    .poll(() => page.evaluate(() => window.persistenceRequests))
    .toBe(1);
  await renameBook(page, "Saved again");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(
    settings.getByText(metadata.version, { exact: true }),
  ).toBeVisible();
  await expect(settings.getByText("Persistent", { exact: true })).toBeVisible();
  await expect(settings.getByText("2 kB", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Saved on this device")).toBeVisible();
  expect(await page.evaluate(() => window.persistenceRequests)).toBe(1);
});

test("the standalone file opens without service worker registration", async ({
  page,
  request,
}) => {
  await page.addInitScript(() => {
    window.registrations = 0;
    Object.defineProperty(navigator, "serviceWorker", {
      value: {
        register() {
          window.registrations++;
          throw new Error("Unexpected registration");
        },
      },
    });
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const path = await (await request.get(`${server}/standalone`)).text();
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  expect(await page.evaluate(() => window.registrations)).toBe(0);
  expect(errors).toEqual([]);
});

test("can request persistence from Settings after an automatic request was declined", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let granted = false,
      calls = 0;
    Object.defineProperty(navigator, "storage", {
      value: {
        persist: async () => {
          granted = ++calls >= 3;
          window.storageCalls = calls;
          return granted;
        },
        persisted: async () => granted,
        estimate: async () => ({ usage: 1024, quota: 2048 }),
      },
    });
  });
  await page.goto(scope());
  await resume(page).click();
  await renameBook(page, "Local sheets");
  await expect.poll(() => page.evaluate(() => window.storageCalls)).toBe(1);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  const request = settings.getByRole("button", {
    name: "Request persistent storage",
  });
  await request.click();
  await expect(settings).toContainText(
    "The browser kept storage non-persistent.",
  );
  await request.click();
  await expect(settings.getByText("Persistent", { exact: true })).toBeVisible();
  await expect(request).toHaveCount(0);
});
test("uses the Drawit mark in the library and every installation icon", async ({
  page,
}) => {
  await page.goto(scope());
  const brand = page.locator(".wordmark img");
  await expect(brand).toBeVisible();
  const marks = await brand.evaluate(async (brand) => {
    const manifest = await (
      await fetch(document.querySelector('link[rel="manifest"]').href)
    ).json();
    return Promise.all(
      [brand.src, ...manifest.icons.map((icon) => icon.src)].map(
        async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 64;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(image, 0, 0, 64, 64);
          const pixels = ctx.getImageData(0, 0, 64, 64).data;
          let ink = 0;
          for (let i = 0; i < pixels.length; i += 4)
            if (pixels[i] > 235 && pixels[i + 3] > 250) ink++;
          return ink;
        },
      ),
    );
  });
  expect(marks).toHaveLength(4);
  for (const pixels of marks) expect(pixels).toBeGreaterThan(150);
});
