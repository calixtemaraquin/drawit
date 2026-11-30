import { _electron as electron, expect, test } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
    await page.getByRole("button", { name: "Resume drawing" }).click();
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
