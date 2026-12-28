import { _electron as electron, expect, test } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
