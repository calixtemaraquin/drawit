import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { openDrawing } from "./drawing.mjs";

// A scan: two pages that are only pictures of text, without a text layer.
async function scannedWorksheet(page) {
  const browser = page.context().browser();
  const other = await browser.newPage({
    viewport: { width: 1240, height: 1754 },
  });
  const pdf = await PDFDocument.create();
  const pages = [
    ["Exercice 1", "Calculer la dérivée de f(x) = x² + 3x.", "Exercice 2"],
    ["Exercice 3", "Montrer que la suite est croissante."],
  ];
  for (const lines of pages) {
    await other.setContent(`
      <body style="margin:120px;font:34px/1.6 serif;color:#111">
        ${lines
          .map((line) =>
            line.startsWith("Exercice")
              ? `<h1 style="font-size:52px;margin:110px 0 30px">${line}</h1>`
              : `<p>${line}</p><p>Justifier chaque étape du raisonnement.</p>`,
          )
          .join("")}
      </body>`);
    const image = await pdf.embedPng(await other.screenshot());
    pdf.addPage([595, 842]).drawImage(image, {
      x: 0,
      y: 0,
      width: 595,
      height: 842,
    });
  }
  await other.close();
  return Buffer.from(await pdf.save());
}

test("reads a scanned worksheet with text recognition to find its exercises", async ({
  page,
  browserName,
}) => {
  // Recognition keeps a CPU core busy for about 20 seconds. Running it in one
  // engine keeps the parallel suite steady; it also works in Firefox.
  test.skip(browserName !== "chromium", "Checked once, in Chromium");
  test.setTimeout(120000);
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "scan.pdf",
    mimeType: "application/pdf",
    buffer: await scannedWorksheet(page),
  });
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await expect(
    dialog.getByText(
      "This PDF is a scan without text. Read it to find its exercises.",
    ),
  ).toBeVisible();
  const external = [];
  page.on("request", (request) => {
    if (!new URL(request.url()).host.startsWith("127.0.0.1"))
      if (!request.url().startsWith("blob:")) external.push(request.url());
  });
  await dialog.getByRole("button", { name: "Read the text (OCR)" }).click();
  await expect(dialog.getByRole("tab", { name: "Exercises 3" })).toBeVisible({
    timeout: 90000,
  });
  await expect(dialog.locator(".exercise-title")).toHaveText([
    "Exercice 1",
    "Exercice 2",
    "Exercice 3",
  ]);
  await expect(dialog.locator(".exercise-pages")).toHaveText([
    "p. 1",
    "p. 1",
    "p. 2",
  ]);
  expect(external).toEqual([]);
});
