import { expect, test } from "@playwright/test";
import { openDrawing } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

const ORPHAN = "image/png/orphan";

test("unused stored files are removed while books keep their PDFs", async ({
  page,
}) => {
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "course.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(1)),
  });
  const sheets = page.getByRole("button", { name: "Sheets 2 / 2" });
  await expect(sheets).toBeVisible();
  await page.getByRole("button", { name: "Books", exact: true }).click();
  await page.getByRole("button", { name: "Resume drawing" }).waitFor();

  const result = await page.evaluate(async (orphan) => {
    const request = (operation) =>
      new Promise((resolve, reject) => {
        operation.onsuccess = () => resolve(operation.result);
        operation.onerror = () => reject(operation.error);
      });
    const keys = async () => {
      const db = await request(indexedDB.open("drawit"));
      try {
        return await request(
          db.transaction("images").objectStore("images").getAllKeys(),
        );
      } finally {
        db.close();
      }
    };
    const db = await request(indexedDB.open("drawit"));
    await new Promise((resolve, reject) => {
      const transaction = db.transaction("images", "readwrite");
      transaction
        .objectStore("images")
        .put({ bytes: Uint8Array.of(1), type: "image/png" }, orphan);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
    const before = await keys();
    const { collectUnusedAssets } = await import("/src/storage.ts");
    const removed = await collectUnusedAssets();
    return { before, removed, after: await keys() };
  }, ORPHAN);

  expect(result.before).toContain(ORPHAN);
  expect(result.removed).toBe(1);
  expect(result.after).toEqual(result.before.filter((key) => key !== ORPHAN));
  expect(result.after.some((key) => key.startsWith("application/pdf/"))).toBe(
    true,
  );
  expect(result.after.some((key) => key.startsWith("image/jpeg/"))).toBe(true);

  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await expect(sheets).toBeVisible();
  await expect(page.getByText("could not be opened")).toHaveCount(0);
});
