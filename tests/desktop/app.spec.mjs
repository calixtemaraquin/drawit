import { _electron as electron, expect, test } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { pdfFixture } from "../e2e/pdf-fixture.mjs";

test("imports a PDF and keeps the library after a restart", async () => {
  const profile = await mkdtemp(join(tmpdir(), "drawit-desktop-"));
  const launch = () =>
    electron.launch({
      args: [".", "--lang=en-US", `--user-data-dir=${profile}`],
    });
  let app;
  try {
    app = await launch();
    let page = await app.firstWindow();
    await page.getByRole("button", { name: "Open Untitled book" }).click();
    await page.getByTestId("import-file").setInputFiles({
      name: "course.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdfFixture(1)),
    });
    await expect(
      page.getByRole("button", { name: "Sheets 2 / 2" }),
    ).toBeVisible();
    await expect(page.getByText("Saved on this device")).toBeVisible();
    await app.close();

    app = await launch();
    page = await app.firstWindow();
    await expect(page.getByRole("list", { name: "Books" })).toContainText(
      "2 sheets",
    );
  } finally {
    await app?.close();
    await rm(profile, { recursive: true, force: true });
  }
});

test("a second launch leaves the library to the first window", async () => {
  const profile = await mkdtemp(join(tmpdir(), "drawit-desktop-"));
  // Playwright adds --no-sandbox by itself, but not to the second launch.
  const args = [
    ".",
    "--no-sandbox",
    "--lang=en-US",
    `--user-data-dir=${profile}`,
  ];
  let app;
  let second;
  try {
    app = await electron.launch({ args });
    const page = await app.firstWindow();
    await expect(page.getByRole("list", { name: "Books" })).toBeVisible();
    second = spawn(createRequire(import.meta.url)("electron"), args);
    const exited = once(second, "exit").then(([code]) => `exited with ${code}`);
    const waited = setTimeout(8000, "still running", { ref: false });
    expect(await Promise.race([exited, waited])).toBe("exited with 0");
    await expect(page.getByRole("list", { name: "Books" })).toBeVisible();
  } finally {
    second?.kill();
    await app?.close();
    await rm(profile, { recursive: true, force: true });
  }
});

// The window that picks a folder belongs to the system. A folder dropped on
// the page gives the same access, so it answers in its place.
async function pickFolder(app, page, folder) {
  await page.evaluate(() => {
    addEventListener("dragover", (event) => event.preventDefault());
    // Drawit waits for this drop: it must never write in the previous folder.
    const folder = new Promise((resolve) =>
      addEventListener(
        "drop",
        (event) => {
          event.preventDefault();
          event.stopImmediatePropagation();
          resolve(event.dataTransfer.items[0].getAsFileSystemHandle());
        },
        { capture: true, once: true },
      ),
    );
    window.showDirectoryPicker = () => folder;
  });
  const devtools = await app.context().newCDPSession(page);
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"])
    await devtools.send("Input.dispatchDragEvent", {
      type,
      x: 300,
      y: 300,
      data,
    });
  expect(
    await page.evaluate(async () => (await window.showDirectoryPicker()).name),
  ).toBe(basename(folder));
}

test("keeps copying the books to a folder after a restart", async () => {
  const profile = await mkdtemp(join(tmpdir(), "drawit-desktop-"));
  // Windows protects its temporary folder: no page may write there.
  const folder = test.info().outputPath("copies");
  await mkdir(folder, { recursive: true });
  const launch = () =>
    electron.launch({
      args: [".", "--lang=en-US", `--user-data-dir=${profile}`],
    });
  let app;
  try {
    app = await launch();
    let page = await app.firstWindow();
    // A folder dropped while the app loads can get lost.
    await expect(page.getByRole("list", { name: "Books" })).toBeVisible();
    // Even the home folder can be chosen; it used to close the app.
    await pickFolder(app, page, homedir());
    await pickFolder(app, page, folder);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: "Choose a folder" }).click();
    await expect(page.getByText(/Last copy: now/)).toBeVisible();
    expect(await readdir(folder)).toEqual(["Untitled book.drawit.json"]);
    await app.close();

    app = await launch();
    page = await app.firstWindow();
    await page.getByRole("button", { name: "New book" }).click();
    await page
      .getByRole("textbox", { name: "Book name" })
      .fill("🏴\u{e0067}\u{e0062}\u{e007f} AC/DC: 1 < 2?");
    await page.getByRole("button", { name: "Create book" }).click();
    await expect
      .poll(() => readdir(folder), { timeout: 15_000 })
      .toContain("🏴 AC-DC- 1 - 2-.drawit.json");
  } finally {
    await app?.close();
    await rm(profile, { recursive: true, force: true });
    await rm(folder, { recursive: true, force: true });
  }
});
