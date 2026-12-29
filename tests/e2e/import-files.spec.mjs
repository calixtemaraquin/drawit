import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { confirmPdfPages, downloadDrawing, openDrawing } from "./drawing.mjs";

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

async function pdf(pages) {
  const document = await PDFDocument.create();
  // A page without text would pass for a scan.
  for (let index = 0; index < pages; index++)
    document.addPage([300, 400]).drawText("Notes", { x: 40, y: 340 });
  return Buffer.from(await document.save()).toString("base64");
}

async function drop(page, files) {
  const dataTransfer = await page.evaluateHandle((items) => {
    const transfer = new DataTransfer();
    for (const { name, type, base64 } of items)
      transfer.items.add(
        new File(
          [Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))],
          name,
          { type },
        ),
      );
    return transfer;
  }, files);
  await page.dispatchEvent(".app", "drop", { dataTransfer });
}

const savedBook = async (page) =>
  JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));

test("adds every dropped file and names the ones that failed", async ({
  page,
}) => {
  await openDrawing(page);
  await drop(page, [
    { name: "one.pdf", type: "application/pdf", base64: await pdf(1) },
    { name: "a.png", type: "image/png", base64: PNG },
    { name: "broken.pdf", type: "application/pdf", base64: btoa("nothing") },
    { name: "notes.txt", type: "text/plain", base64: btoa("text") },
    { name: "b.png", type: "image/png", base64: PNG },
    { name: "three.pdf", type: "application/pdf", base64: await pdf(3) },
  ]);
  await confirmPdfPages(page, "2-3");
  await expect(page.locator(".toast")).toContainText(
    "Added 4 of 6 files. Not added: notes.txt, broken.pdf",
  );

  const book = await savedBook(page);
  // Images join the sheet that was open; each PDF page becomes a sheet.
  expect(book.pages).toHaveLength(4);
  const images = book.pages[0].json.objects;
  expect(images.map((image) => image.label)).toEqual(["a.png", "b.png"]);
  expect(images[1].left).toBeGreaterThan(images[0].left);
});

test("closing the page picker skips that PDF and goes on with the next file", async ({
  page,
}) => {
  await openDrawing(page);
  await drop(page, [
    { name: "two.pdf", type: "application/pdf", base64: await pdf(2) },
    { name: "one.pdf", type: "application/pdf", base64: await pdf(1) },
  ]);
  const picker = page.getByRole("dialog", { name: "Import from PDF" });
  await expect(picker).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".toast")).toContainText(
    "Added 1 of 2 files. Not added: two.pdf",
  );
  expect((await savedBook(page)).pages).toHaveLength(2);
});

test("imports several books into the project that was open", async ({
  page,
}) => {
  await openDrawing(page);
  const book = await savedBook(page);
  const file = (name) => ({
    name: `${name}.drawit.json`,
    type: "application/json",
    base64: Buffer.from(JSON.stringify({ ...book, name })).toString("base64"),
  });
  await drop(page, [file("Algebra"), file("Geometry")]);
  await expect(page.locator(".toast")).toContainText("Added 2 files.");
  await expect(page.locator(".book-title")).toHaveText("Geometry");
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("option", { name: /^Open book: Algebra/ }),
  ).toBeVisible();
});

test("the drop area names the book that receives the files", async ({
  page,
}) => {
  await openDrawing(page);
  const name = await page.locator(".book-title").innerText();
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["x"], "x.png", { type: "image/png" }));
    return transfer;
  });
  await page.dispatchEvent(".app", "dragover", { dataTransfer });
  await expect(page.locator(".drop-overlay")).toContainText(
    `Images and PDFs go into “${name}”.`,
  );
});

test("an imported book cannot load an image from the network", async ({
  page,
}) => {
  const requests = [];
  await page.route("https://tracker.invalid/**", (route) => {
    requests.push(route.request().url());
    return route.fulfill({
      contentType: "image/png",
      body: Buffer.from(PNG, "base64"),
    });
  });
  await openDrawing(page);
  const book = await savedBook(page);
  book.pages[0].json.objects = [
    { type: "Image", id: "a", src: "https://tracker.invalid/opened.png" },
    { type: "Image", id: "b", src: `data:image/png;base64,${PNG}` },
    { type: "Rect", id: "c", width: 50, height: 50 },
  ];
  await drop(page, [
    {
      name: "shared.drawit.json",
      type: "application/json",
      base64: Buffer.from(JSON.stringify(book)).toString("base64"),
    },
  ]);
  await expect(page.locator(".toast")).toContainText("Book added");
  await downloadDrawing(page, "Current sheet as PNG");
  expect(requests).toEqual([]);

  // The rest of the sheet stays, and drawing on it drops the blocked image.
  await page.mouse.move(450, 400);
  await page.mouse.down();
  await page.mouse.move(600, 430, { steps: 5 });
  await page.mouse.up();
  const { objects } = (await savedBook(page)).pages[0].json;
  expect(objects.map((object) => object.id).slice(0, -1)).toEqual(["b", "c"]);
});
