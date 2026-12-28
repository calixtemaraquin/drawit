import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test as base } from "@playwright/test";
import { goHome, resume } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

// The pages of Playwright are private windows, where Chrome 153 closes as soon
// as it reads a stored folder back. These tests get a normal profile instead.
const test = base.extend({
  context: async ({ playwright, launchOptions, baseURL, viewport }, use) => {
    const profile = await mkdtemp(join(tmpdir(), "drawit-profile-"));
    const context = await playwright.chromium.launchPersistentContext(profile, {
      ...launchOptions,
      baseURL,
      viewport,
    });
    await use(context);
    await context.close();
    await rm(profile, { recursive: true, force: true });
  },
});

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const settings = (page) =>
  page.getByRole("dialog", { name: "Settings", exact: true });
const banner = (page) =>
  page.getByRole("complementary", { name: "Backup folder" });

// A folder of the browser's private storage stands in for one on the disk.
async function start(page) {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(
        window.picked ?? "Backups",
        { create: true },
      );
  });
  await page.goto("/");
}

async function newBook(page, name) {
  await button(page, "New book").click();
  await page.getByRole("textbox", { name: "Book name" }).fill(name);
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText(name);
}

async function openSettings(page) {
  await button(page, "Settings").click();
  await expect(settings(page)).toBeVisible();
}

async function chooseFolder(page) {
  await openSettings(page);
  await button(settings(page), "Choose a folder").click();
  await expect(settings(page)).toContainText("Last copy: now");
  await page.keyboard.press("Escape");
}

// The files of the folder, by name.
const files = (page, folder = "Backups") =>
  page.evaluate(async (folder) => {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle(folder, { create: true });
    const found = {};
    for await (const [name, handle] of directory.entries())
      found[name] = await (await handle.getFile()).text();
    return found;
  }, folder);
const names = async (page) => Object.keys(await files(page)).sort();

// Loses the images and PDFs of every book, after one more change to each.
const damage = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        indexedDB.open("drawit").onsuccess = ({ target }) => {
          const change = target.result.transaction(
            ["images", "projects"],
            "readwrite",
          );
          change.objectStore("images").clear();
          const books = change.objectStore("projects");
          books.get("library").onsuccess = ({ target }) => {
            const { result } = target;
            for (const entry of result.entries)
              entry.revision = (entry.revision ?? 0) + 1;
            books.put(result, "library");
          };
          change.oncomplete = resolve;
        };
      }),
  );

test.describe("backup folder", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "Only Chrome, Edge and the desktop app can write to a folder.",
  );

  test("copies every book as a file that Drawit can reopen", async ({
    page,
    browser,
  }) => {
    await start(page);
    await resume(page);
    await page.getByTestId("import-file").setInputFiles({
      name: "course.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdfFixture(1)),
    });
    await expect(button(page, "Sheets 2 / 2")).toBeVisible();
    await goHome(page);
    await newBook(page, "AC/DC");
    await chooseFolder(page);
    const copies = await files(page);
    expect(Object.keys(copies).sort()).toEqual([
      "AC-DC.drawit.json",
      "Untitled book.drawit.json",
    ]);

    const other = await browser.newContext();
    try {
      const fresh = await other.newPage();
      await fresh.goto(page.url());
      await resume(fresh);
      await fresh.getByTestId("import-file").setInputFiles(
        // The last one stays open.
        ["AC-DC.drawit.json", "Untitled book.drawit.json"].map((name) => ({
          name,
          mimeType: "application/json",
          buffer: Buffer.from(copies[name]),
        })),
      );
      await expect(fresh.getByText("Added 2 files.")).toBeVisible();
      await expect(button(fresh, "Sheets 2 / 2")).toBeVisible();
      await expect(fresh.locator(".sidebar")).toContainText("AC/DC");
    } finally {
      await other.close();
    }
  });

  test("follows a change and a new name, and keeps the copy of a deleted book", async ({
    page,
  }) => {
    await start(page);
    await newBook(page, "Algebra");
    await chooseFolder(page);
    await button(page, "New sheet").click();
    await expect
      .poll(
        async () =>
          JSON.parse((await files(page))["Algebra.drawit.json"]).pages.length,
        { timeout: 10_000 },
      )
      .toBe(2);

    await page.locator("button.book-title").click();
    const field = page.getByRole("textbox", { name: "Book name" });
    await field.fill("Geometry");
    await field.press("Enter");
    await expect
      .poll(() => names(page), { timeout: 10_000 })
      .toEqual(["Geometry.drawit.json", "Untitled book.drawit.json"]);

    await goHome(page);
    await page.getByRole("button", { name: "Open Untitled book" }).click();
    await goHome(page);
    await button(page, "Delete Geometry").click();
    await expect(page.getByText("Book moved to the trash.")).toBeVisible();
    await page.reload();
    await openSettings(page);
    await expect(settings(page)).toContainText("Last copy: now");
    expect(await names(page)).toEqual([
      "Geometry.drawit.json",
      "Untitled book.drawit.json",
    ]);
  });

  test("never writes over a file it did not make", async ({ page }) => {
    await start(page);
    await page.evaluate(async () => {
      const folder = await window.showDirectoryPicker();
      const file = await folder.getFileHandle("untitled book.drawit.json", {
        create: true,
      });
      const stream = await file.createWritable();
      await stream.write("An older library");
      await stream.close();
    });
    await chooseFolder(page);
    const copies = await files(page);
    expect(copies["untitled book.drawit.json"]).toBe("An older library");
    expect(Object.keys(copies)).toContain("Untitled book 2.drawit.json");

    // The same folder again: the files are known, none is added.
    await openSettings(page);
    await button(settings(page), "Change folder").click();
    await expect(settings(page)).toContainText("Last copy: now");
    expect(await names(page)).toHaveLength(2);
  });

  test("copies the other books when one is damaged, and says so", async ({
    page,
  }) => {
    await start(page);
    await newBook(page, "Damaged");
    await page.getByTestId("import-file").setInputFiles({
      name: "course.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdfFixture(1)),
    });
    await expect(button(page, "Sheets 2 / 2")).toBeVisible();
    await goHome(page);
    await damage(page);
    await openSettings(page);
    await button(settings(page), "Choose a folder").click();
    await expect(settings(page)).toContainText(
      "Some books could not be copied to “Backups”.",
    );
    await page.keyboard.press("Escape");
    expect(await names(page)).toEqual(["Untitled book.drawit.json"]);
    await button(banner(page), "Ignore").click();
    await expect(banner(page)).toHaveCount(0);
  });

  test("keeps the last good copy of a book that got damaged since", async ({
    page,
  }) => {
    await start(page);
    await resume(page);
    await page.getByTestId("import-file").setInputFiles({
      name: "course.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdfFixture(1)),
    });
    await expect(button(page, "Sheets 2 / 2")).toBeVisible();
    await goHome(page);
    await newBook(page, "Algebra");
    await goHome(page);
    await chooseFolder(page);
    const before = (await files(page))["Untitled book.drawit.json"];
    await damage(page);
    for (let start = 0; start < 3; start++) {
      await page.reload();
      await expect(banner(page)).toContainText("could not be copied");
    }
    const after = (await files(page))["Untitled book.drawit.json"];
    expect(after === before).toBe(true);
  });

  test("asks before it goes on when the browser took the access back", async ({
    page,
  }) => {
    await start(page);
    await chooseFolder(page);
    await page.addInitScript(() => {
      let state = "prompt";
      const handle = FileSystemHandle.prototype;
      handle.queryPermission = async () => state;
      handle.requestPermission = async () => (state = "granted");
    });
    await page.reload();
    await expect(banner(page)).toContainText(
      "The backup to “Backups” is paused.",
    );
    await newBook(page, "Algebra");
    expect(await names(page)).toEqual(["Untitled book.drawit.json"]);
    await button(banner(page), "Resume").click();
    await expect(banner(page)).toHaveCount(0);
    expect(await names(page)).toHaveLength(2);
  });

  test("says when the folder is gone and when it is told to stop", async ({
    page,
  }) => {
    await start(page);
    await chooseFolder(page);
    await page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      await root.removeEntry("Backups", { recursive: true });
    });
    await page.reload();
    await expect(banner(page)).toContainText(
      "Drawit cannot find the backup folder “Backups”.",
    );
    await button(banner(page), "Settings").click();
    await page.evaluate(() => (window.picked = "New place"));
    await button(settings(page), "Change folder").click();
    await expect(settings(page)).toContainText("New place");
    await expect(settings(page)).toContainText("Last copy: now");
    await expect(banner(page)).toHaveCount(0);

    await button(settings(page), "Stop the backup").click();
    await expect(button(settings(page), "Choose a folder")).toBeVisible();
    await page.keyboard.press("Escape");
    await newBook(page, "Algebra");
    await page.reload();
    await openSettings(page);
    await expect(button(settings(page), "Choose a folder")).toBeVisible();
    expect(Object.keys(await files(page, "New place"))).toEqual([
      "Untitled book.drawit.json",
    ]);
  });
});

base("tells where a folder cannot be used", async ({ page }) => {
  await page.addInitScript(() => {
    delete window.showDirectoryPicker;
  });
  await page.goto("/");
  await openSettings(page);
  await expect(settings(page)).toContainText(
    "This browser cannot write to a folder.",
  );
  await expect(button(settings(page), "Choose a folder")).toHaveCount(0);
});
