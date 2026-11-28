import { test, expect } from "@playwright/test";

test("exports the complete editable book when the storage quota is full", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (typeof key === "string" && key.startsWith("project:"))
        throw new DOMException("Full", "QuotaExceededError");
      return put.call(this, value, key);
    };
  });
  await page.keyboard.press("Control+Enter");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download a copy" }).click();
  const file = await pending;
  const { readFile } = await import("node:fs/promises");
  const bytes = await readFile(await file.path());
  expect(JSON.parse(bytes).pages).toHaveLength(2);
  const fresh = await page.context().browser().newContext();
  try {
    const reopened = await fresh.newPage();
    await reopened.goto(page.url());
    await reopened.getByRole("button", { name: "Resume drawing" }).click();
    await reopened.getByTestId("import-file").setInputFiles({
      name: "backup.drawit.json",
      mimeType: "application/json",
      buffer: bytes,
    });
    await expect(
      reopened.getByRole("button", { name: "Sheets 2 / 2" }),
    ).toBeVisible();
  } finally {
    await fresh.close();
  }
});
