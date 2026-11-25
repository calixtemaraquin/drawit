import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openAtActualSize, openDrawing, pointer } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

export async function key(canvas, shortcut) {
  await canvas.focus();
  await canvas.page().keyboard.press(shortcut);
}

export async function sweep(
  canvas,
  points,
  options = { pointerType: "mouse" },
) {
  await pointer(canvas, "pointerdown", ...points[0], options);
  for (const point of points.slice(1))
    await pointer(canvas, "pointermove", ...point, options);
  await pointer(canvas, "pointerup", ...points.at(-1), options);
}

export async function rectangle(page, canvas, start, end) {
  await page.getByRole("button", { name: "Rectangle (R)" }).click();
  await sweep(canvas, [start, end]);
}

export async function downloadBook(page, format = /^Editable Drawit book/) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: format }).click();
  return readFile(await (await download).path());
}

export async function marks(page) {
  const book = JSON.parse(await downloadBook(page));
  return book.pages.find(({ id }) => id === book.activePage).json.objects;
}

test("Select can use a concave lasso and switch back to rectangle selection", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  await rectangle(page, canvas, [105, 115], [155, 145]);
  await rectangle(page, canvas, [235, 115], [285, 145]);
  await rectangle(page, canvas, [235, 230], [285, 260]);
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await page.getByRole("button", { name: "Lasso", exact: true }).click();
  await page.getByRole("button", { name: "Hide tool settings" }).click();

  await sweep(canvas, [
    [80, 90],
    [310, 90],
    [310, 170],
    [190, 170],
    [190, 290],
    [80, 290],
    [80, 90],
  ]);
  await key(canvas, "Delete");
  expect((await marks(page)).map(({ left, top }) => [left, top])).toEqual([
    [235, 230],
  ]);
  await key(canvas, "Control+z");

  await page.getByRole("button", { name: "Show tool settings" }).click();
  await page
    .getByRole("group", { name: "Selection mode" })
    .getByRole("button", { name: "Rectangle", exact: true })
    .click();
  await page.getByRole("button", { name: "Hide tool settings" }).click();
  await sweep(canvas, [
    [80, 85],
    [170, 170],
  ]);
  await key(canvas, "Delete");
  expect((await marks(page)).map(({ left }) => left)).toEqual([235, 235]);
});

test("group and ungroup each undo in one step, and intersecting erasures stay vector", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  await sweep(
    canvas,
    Array.from({ length: 22 }, (_, i) => [105 + i * 10, 140]),
  );
  await rectangle(page, canvas, [155, 180], [225, 215]);
  await key(canvas, "e");
  await sweep(canvas, [
    [210, 110],
    [210, 140],
    [210, 172],
  ]);
  await sweep(canvas, [
    [219, 111],
    [219, 140],
    [219, 170],
  ]);
  await key(canvas, "v");
  await sweep(canvas, [
    [70, 100],
    [340, 245],
  ]);
  await key(canvas, "Control+g");

  const [group] = await marks(page);
  expect(group).toMatchObject({ type: "Group", userGroup: true });
  expect(group.objects.map(({ type }) => type)).toEqual(["Path", "Rect"]);
  expect(group.objects[0].clipPath).toMatchObject({
    inverted: true,
    softEraser: true,
  });

  await key(canvas, "Control+z");
  expect((await marks(page)).map(({ type }) => type)).toEqual(["Path", "Rect"]);
  await key(canvas, "Control+Shift+z");
  expect((await marks(page))[0].id).toBe(group.id);

  const pdf = await page.evaluate(
    async (bytes) => {
      const { groupPdfPixels } = await import("/tests/e2e/pdf-browser.mjs");
      return groupPdfPixels(bytes);
    },
    Array.from(await downloadBook(page, /^Book as PDF/)),
  );
  expect(pdf.images).toBe(0);
  expect(pdf.paths).toBeGreaterThanOrEqual(4);
  expect(pdf.ink).toBeLessThan(70);
  expect(pdf.erased).toBe(255);

  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + 155, box.y + 140);
  await key(canvas, "Control+Shift+g");
  expect((await marks(page)).map(({ type }) => type)).toEqual(["Path", "Rect"]);
  await key(canvas, "Control+z");
  expect((await marks(page))[0].id).toBe(group.id);
  await key(canvas, "Control+Shift+z");
  const objects = await marks(page);
  expect(objects.map(({ id }) => id)).toEqual(
    group.objects.map(({ id }) => id),
  );
  expect(objects[0].clipPath.path).toEqual(group.objects[0].clipPath.path);
});

test("copies between sheets and cuts between books with independent notes and preserved objects", async ({
  page,
}) => {
  test.setTimeout(60000);
  const canvas = await openDrawing(page);
  const source = await page.evaluate(async () =>
    (await import("/tests/e2e/selection-browser.mjs")).clipboardFixture(),
  );
  await page.getByTestId("import-file").setInputFiles({
    name: "source.drawit.json",
    mimeType: "application/json",
    buffer: Buffer.from(source),
  });
  const bookName = page
    .locator(".app-header")
    .getByRole("textbox", { name: "Book name" });
  await expect(bookName).toHaveValue("Clipboard source");
  await expect(bookName).toBeEnabled();
  await key(canvas, "v");
  const box = await canvas.boundingBox();
  await sweep(canvas, [
    [12, 12],
    [box.width - 12, box.height - 12],
  ]);
  await key(canvas, "Control+c");
  await key(canvas, "Control+Enter");
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  await key(canvas, "Control+v");
  await expect(page.getByRole("button", { name: "Sheet notes" })).toBeVisible();

  const [ink, table, group, signature] = await marks(page);
  expect(ink.clipPath).toMatchObject({
    type: "Path",
    inverted: true,
    softEraser: true,
  });
  expect(ink.id).not.toBe("ink");
  expect(table).toMatchObject({
    tableRows: 1,
    tableColumns: 1,
    objects: [{ text: "Cell A1" }],
  });
  expect(group).toMatchObject({
    userGroup: true,
    objects: [
      { annotationKind: "note", noteText: "Source note" },
      {
        annotationKind: "stamp",
        objects: [{ type: "Rect" }, { text: "REVIEWED" }],
      },
    ],
  });
  expect(group.objects[0].id).not.toBe("note");
  expect(signature).toMatchObject({
    annotationKind: "signature",
    objects: [{ type: "Path" }],
  });

  await page.getByRole("button", { name: "Sheet notes" }).click();
  await page.getByRole("button", { name: "Source note" }).click();
  const editor = page.getByRole("form", { name: "Edit sheet note" });
  await editor.getByLabel("Note").fill("Edited on the second sheet");
  await editor.getByRole("button", { name: "Save note" }).click();
  await key(canvas, "Control+x");
  expect(await marks(page)).toEqual([]);

  await page.getByRole("button", { name: "Previous sheet" }).click();
  await expect(
    page.getByRole("button", { name: "Sheets 1 / 2" }),
  ).toBeVisible();
  const original = await marks(page);
  expect(original[2].objects[0]).toMatchObject({
    id: "note",
    noteText: "Source note",
  });

  await page.getByRole("button", { name: "Books", exact: true }).click();
  await page.getByRole("button", { name: "New book", exact: true }).click();
  await page
    .getByPlaceholder("Book name", { exact: true })
    .fill("Clipboard destination");
  await page.getByRole("button", { name: "Create book", exact: true }).click();
  await expect(bookName).toHaveValue("Clipboard destination");
  await expect(bookName).toBeEnabled();
  await key(canvas, "Control+v");
  await expect(page.getByRole("button", { name: "Sheet notes" })).toBeVisible();
  const pasted = await marks(page);
  expect(pasted.map(({ label }) => label)).toEqual([
    ink.label,
    table.label,
    group.label,
    signature.label,
  ]);
  expect(pasted[0].clipPath).toEqual(ink.clipPath);
  expect(pasted[2].objects[0].id).not.toBe(group.objects[0].id);
  expect(pasted[2].objects[0].noteText).toBe("Edited on the second sheet");
});

test("PDF text copy uses native text selection without replacing the internal clipboard", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await rectangle(page, canvas, [115, 125], [175, 166]);
  await page.evaluate(() => {
    window.nativeCopies = 0;
    document.addEventListener("copy", () => window.nativeCopies++);
  });
  await key(canvas, "Control+c");
  expect(await page.evaluate(() => window.nativeCopies)).toBe(0);

  await page.getByTestId("import-file").setInputFiles({
    name: "text.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(1)),
  });
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  await key(canvas, "s");
  const text = page.getByText("Original page 1", { exact: true });
  await expect(text).toBeAttached();
  await text.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.keyboard.press("Control+c");
  expect(await page.evaluate(() => window.nativeCopies)).toBe(1);
  await page.evaluate(() => {
    const input = document.createElement("textarea");
    input.id = "pdf-clipboard-check";
    document.body.append(input);
    input.focus();
  });
  await page.keyboard.press("Control+v");
  await expect(page.locator("#pdf-clipboard-check")).toHaveValue(
    "Original page 1",
  );
  await page
    .locator("#pdf-clipboard-check")
    .evaluate((element) => element.remove());
  await key(canvas, "v");
  await key(canvas, "Control+v");
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeEnabled();
  expect((await marks(page)).map(({ type }) => type)).toEqual(["Rect"]);
});

test("pastes PNG and JPEG files at the center without overwriting copied objects", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  await rectangle(page, canvas, [65, 75], [115, 120]);
  await key(canvas, "Control+c");
  const viewport = await canvas.boundingBox();
  for (const type of ["image/png", "image/jpeg"]) {
    const handled = await canvas.evaluate(async (element, type) => {
      const source = document.createElement("canvas");
      source.width = 28;
      source.height = 24;
      const context = source.getContext("2d");
      context.fillStyle = "#c1243b";
      context.fillRect(0, 0, 28, 24);
      const image = await new Promise((resolve) =>
        source.toBlob(resolve, type),
      );
      const data = new DataTransfer();
      data.setData("text/plain", "System clipboard text");
      data.items.add(
        new File([image], type === "image/png" ? "clip.png" : "clip.jpg", {
          type,
        }),
      );
      const event = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(event, "clipboardData", { value: data });
      return !element.dispatchEvent(event);
    }, type);
    expect(handled).toBe(true);
    await expect(
      page.getByRole("button", { name: "Export", exact: true }),
    ).toBeEnabled();
    const pasted = (await marks(page)).at(-1);
    expect(pasted.type).toBe("Image");
    expect(pasted.src).toContain(`data:${type};base64,`);
    expect(pasted.left + (pasted.width * pasted.scaleX) / 2).toBeCloseTo(
      viewport.width / 2,
    );
    expect(pasted.top + (pasted.height * pasted.scaleY) / 2).toBeCloseTo(
      viewport.height / 2,
    );
  }
  await key(canvas, "Control+z");
  expect((await marks(page)).map(({ type }) => type)).toEqual([
    "Rect",
    "Image",
  ]);
  await canvas.evaluate((element) => {
    const data = new DataTransfer();
    data.setData("text/plain", "Only system clipboard text");
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  });
  expect((await marks(page)).map(({ type }) => type)).toEqual([
    "Rect",
    "Image",
    "Rect",
  ]);
});

test("warns about unsupported stamp characters while typing and exports a corrected stamp", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await page.getByRole("button", { name: "Annotation tools" }).click();
  await page
    .getByRole("region", { name: "Annotation tools" })
    .getByRole("button", { name: "Stamp" })
    .click();
  const input = page.getByLabel("Stamp text");
  await input.fill("Draft Ω Ω");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByRole("status").filter({ hasText: "Unsupported by the PDF font" }),
  ).toHaveText("Unsupported by the PDF font · “Ω”");
  await sweep(canvas, [[150, 150]]);
  expect(await marks(page)).toEqual([]);

  await input.fill("Cafe\u0301");
  await expect(input).toHaveAttribute("aria-invalid", "false");
  await sweep(canvas, [[150, 150]]);
  const [stamp] = await marks(page);
  expect(stamp.objects[1].text).toBe("Café");
  const [pdf] = await page.evaluate(
    async (bytes) => {
      const { annotationPDFSummary } =
        await import("/tests/e2e/pdf-browser.mjs");
      return annotationPDFSummary(bytes);
    },
    Array.from(await downloadBook(page, /^Book as PDF/)),
  );
  expect(pdf.text).toContain("Café");
  expect(pdf.images).toBe(0);
});
