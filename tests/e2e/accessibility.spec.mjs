import { expect, test } from "@playwright/test";
import { audit } from "./audit.mjs";
import {
  confirmPdfPages,
  insert,
  more,
  openAtActualSize,
  openDrawing,
  resume,
  savedObjects,
} from "./drawing.mjs";
import { exerciseFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const bar = (page) => page.getByRole("toolbar", { name: "Selection" });
async function run(page, command) {
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Search commands" });
  await search.fill(command);
  await search.press("Enter");
}
async function importPages(page) {
  await page.getByTestId("import-file").setInputFiles({
    name: "TD.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await exerciseFixture()),
  });
  await page.getByRole("tab", { name: "Pages 2" }).click();
  await confirmPdfPages(page);
  await expect(page.getByText(/^Added 2 PDF sheets/)).toBeVisible();
}
// Places are given on the sheet, which starts at the corner of the canvas.
async function studio(page) {
  const canvas = await openAtActualSize(page);
  const { x, y } = await canvas.boundingBox();
  return (left, top) => [x + left, y + top];
}
const middle = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
};
const places = async (page) =>
  (await savedObjects(page)).map(({ left, top }) => [
    Math.round(left),
    Math.round(top),
  ]);

// The controls that cannot be brought on the screen.
const lost = (page) =>
  page.evaluate(() => {
    const dialog = document.querySelector("dialog[open]") ?? document;
    const out = ({ left, top, right, bottom }) =>
      left < -1 ||
      top < -1 ||
      right > innerWidth + 1 ||
      bottom > innerHeight + 1;
    return [...dialog.querySelectorAll("button, input, select, textarea")]
      .filter((node) => !node.closest("[inert], .sheet-objects, .toast"))
      .filter((node) => node.checkVisibility({ visibilityProperty: true }))
      .filter((node) => {
        if (!out(node.getBoundingClientRect())) return false;
        node.scrollIntoView({ block: "nearest", inline: "nearest" });
        return out(node.getBoundingClientRect());
      })
      .map((node) => node.ariaLabel || node.textContent || node.type);
  });

for (const [size, viewport, settings] of [
  ["a desk", { width: 1280, height: 800 }],
  ["a phone", { width: 390, height: 700 }],
  [
    "a phone with a larger interface",
    { width: 390, height: 700 },
    { "drawit.size": "1.5" },
  ],
  [
    "a phone with wider text",
    { width: 390, height: 700 },
    { "drawit.spacing": "wide" },
  ],
])
  test(`menus and dialogs meet automated WCAG 2.2 AA checks on ${size}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const check = async () => {
      await audit(page);
      expect(await lost(page)).toEqual([]);
      const sideways = await page
        .locator("dialog[open], .popover")
        .evaluateAll((boxes) =>
          boxes
            .filter((box) => box.scrollWidth > box.clientWidth + 1)
            .map((box) => box.className),
        );
      expect(sideways).toEqual([]);
    };
    await page.setViewportSize(viewport);
    await page.addInitScript((values) => {
      for (const key in values) localStorage.setItem(key, values[key]);
    }, settings);
    await openDrawing(page);
    await importPages(page);
    await check();
    // axe-core takes a message behind a dialog for one that covers it.
    await page.addStyleTag({ content: ".toast { display: none; }" });
    await button(page, "Show tool settings").click();
    await check();
    await button(page, "More options").click();
    await check();
    await page.keyboard.press("Escape");
    for (const [command, title] of [
      ["Insert equation", "Equation"],
      ["Insert a solid", "Solid or surface"],
      ["Insert code", "Code"],
      ["Alignment settings", "Alignment settings"],
      ["Clip from PDF", "Clip from PDF"],
      ["Settings", "Settings"],
    ]) {
      await run(page, command);
      const dialog = page.getByRole("dialog", { name: title, exact: true });
      await expect(dialog).toBeVisible();
      await check();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    }
    await insert(page, "Ruler");
    await check();
  });

test("Tab goes through the sheet to the tools, and closes the menu it leaves", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  const dock = page.getByRole("toolbar", { name: "Drawing tools" });
  await button(page, "More options").focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("region", { name: "More options" });
  await expect(menu).toBeVisible();
  await button(menu, "Help and shortcuts").focus();
  await page.keyboard.press("Tab");
  await expect(canvas).toBeFocused();
  await expect(menu).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(button(page, "Select (V)")).toBeFocused();
  await expect(dock).toBeVisible();

  // After a click on the sheet, it hides the controls and brings them back.
  await canvas.click({ position: { x: 300, y: 300 } });
  await page.keyboard.press("Tab");
  await expect(dock).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(dock).toBeVisible();
});

test("shapes, lines and arrows need no drag", async ({ page }) => {
  const at = await studio(page);
  await page.keyboard.press("r");
  await page.mouse.click(...at(400, 300));
  await page.keyboard.press("o");
  await page.mouse.click(...at(800, 300));
  await page.keyboard.press("l");
  await page.mouse.click(...at(400, 600));
  await page.mouse.click(...at(700, 720));
  // A line begun, then left for another tool, is forgotten.
  await page.keyboard.press("a");
  await page.mouse.click(...at(100, 100));
  await page.keyboard.press("v");
  await page.mouse.click(...at(1200, 800));
  const [rectangle, ellipse, line, ...others] = await savedObjects(page);
  expect(others).toEqual([]);
  expect(rectangle).toMatchObject({
    left: 400,
    top: 300,
    width: 160,
    height: 100,
  });
  expect(ellipse).toMatchObject({ left: 800, top: 300, rx: 80, ry: 50 });
  expect(line.annotationKind).toBe("line");
  expect(line.width).toBeCloseTo(300, -1);
  expect(line.height).toBeCloseTo(120, -1);
});

test("a selection moves, turns and grows with buttons that stay in place", async ({
  page,
}) => {
  const at = await studio(page);
  await page.keyboard.press("r");
  await page.mouse.click(...at(400, 300));
  await button(bar(page), "Move and align").click();
  const place = await bar(page).boundingBox();
  // The buttons leave the selection in sight.
  const choices = bar(page).getByRole("group", { name: "Move and align" });
  expect((await choices.boundingBox()).y).toBeGreaterThan(place.y);
  for (const name of ["Move right", "Move right", "Move down", "Move up"])
    await button(bar(page), name).click();
  expect(await bar(page).boundingBox()).toEqual(place);
  expect(await places(page)).toEqual([[440, 300]]);
  await resume(page);
  await page.keyboard.press("v");
  await page.mouse.click(...at(460, 300));
  await button(bar(page), "Move and align").click();
  await button(bar(page), "Turn right").click();
  await button(bar(page), "Make larger").click();
  // Only the view takes the bar along.
  const before = await bar(page).boundingBox();
  await page.keyboard.press("0");
  await expect.poll(() => bar(page).boundingBox()).not.toEqual(before);
  const [turned] = await savedObjects(page);
  expect(turned.angle).toBe(15);
  expect(turned.scaleX).toBeCloseTo(1.1);
});

test("arrow keys move the selection in one step to undo, or else the view", async ({
  page,
}) => {
  const at = await studio(page);
  await page.keyboard.press("r");
  await page.mouse.click(...at(400, 300));
  await page.keyboard.press("Shift+ArrowDown");
  for (let count = 0; count < 5; count++)
    await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");
  expect(await places(page)).toEqual([[405, 310]]);
  await resume(page);
  await page.keyboard.press("Control+z");
  expect(await places(page)).toEqual([[400, 310]]);

  // Without a selection, the sheet slides the other way.
  await resume(page);
  await page.keyboard.press("v");
  await page.keyboard.press("ArrowRight");
  await page.mouse.click(...at(420 - 60, 310));
  await expect(bar(page)).toBeVisible();
});

test("the hand centers what it presses, and objects add up one by one", async ({
  page,
}) => {
  const at = await studio(page);
  const canvas = page.locator("canvas.upper-canvas");
  await page.keyboard.press("r");
  await page.mouse.click(...at(400, 300));
  await page.keyboard.press("h");
  await page.mouse.click(...at(400, 300));
  const [x, y] = await middle(canvas);
  await page.keyboard.press("r");
  await page.mouse.click(x + 300, y);
  await page.keyboard.press("Escape");
  await button(page, "Show tool settings").click();
  await button(page, "One by one").click();
  const [left, top] = await middle(canvas);
  // Showing the settings narrows the frame, not the place of the sheet.
  expect(top).toBe(y);
  expect(left).toBeLessThan(x);
  await page.mouse.click(x + 40, y);
  await page.mouse.click(x + 340, y);
  await expect(button(page, "Group selection")).toBeVisible();
  // Pressed again, an object leaves the selection.
  await page.mouse.click(x + 40, y);
  await expect(button(page, "Group selection")).toHaveCount(0);
  await expect(bar(page)).toBeVisible();
});

test("guides and instruments go where two clicks or the keyboard say", async ({
  page,
}) => {
  const at = await studio(page);
  await more(page, "Alignment settings");
  const dialog = page.getByRole("dialog", { name: "Alignment settings" });
  await dialog.getByLabel("Show rulers").check();
  await dialog.getByLabel("Position (px)").fill("200");
  await button(dialog, "Add a guide").click();
  await dialog.getByLabel("Direction of the guide").selectOption("y");
  await dialog.getByLabel("Position (px)").press("Enter");
  await expect(dialog.getByRole("listitem")).toContainText([
    "vertical guide at 200 px",
    "horizontal guide at 200 px",
  ]);
  await button(dialog, "Close alignment settings").click();
  await button(page, "Move vertical guide at 200 px").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(button(page, "Move vertical guide at 211 px")).toBeFocused();

  await insert(page, "Ruler");
  const move = button(page, "Move");
  await move.click();
  await expect(move).toHaveAttribute("aria-pressed", "true");
  await page.mouse.click(...at(700, 600));
  await expect(move).toHaveAttribute("aria-pressed", "false");
  const [x, y] = await middle(move);
  expect(Math.hypot(x - at(700, 600)[0], y - at(700, 600)[1])).toBeLessThan(1);
  const zero = await middle(page.locator(".geometry-zero"));
  await button(page, "Turn").click();
  await page.mouse.click(zero[0], zero[1] - 400);
  // The handle is below the edge: the edge turns a little further.
  await expect(page.getByRole("spinbutton", { name: "Angle" })).toHaveValue(
    "98",
  );
});

test("a crop takes two clicks, and the menu of a sheet moves it", async ({
  page,
}) => {
  await openDrawing(page);
  await importPages(page);
  await run(page, "Clip from PDF");
  const preview = page.locator(".clip-preview");
  await expect(button(page, "Select entire page")).toBeEnabled();
  // The exercises, found a little later, push the preview down.
  await expect(
    page.getByRole("group", { name: "Exercises on this page" }),
  ).toBeVisible();
  const { x, y, width, height } = await preview.boundingBox();
  await page.mouse.click(x + width * 0.8, y + height * 0.5);
  await page.mouse.click(x + width * 0.2, y + height * 0.1);
  await page.getByText("Adjust crop").click();
  for (const [name, value] of [
    ["Left (%)", 20],
    ["Top (%)", 10],
    ["Width (%)", 60],
    ["Height (%)", 40],
  ])
    expect(
      Number(await page.getByLabel(name, { exact: true }).inputValue()),
    ).toBeCloseTo(value, -0.5);
  await page.keyboard.press("Escape");

  const sheets = page.locator(".sheet-list-item");
  const names = await sheets.allTextContents();
  await page.locator(".sheet-row").last().hover();
  await page
    .getByRole("button", { name: /^Actions for/ })
    .last()
    .click();
  const up = button(page, "Move sheet up");
  for (let step = 1; step < names.length; step++) await up.click();
  await expect(up).toHaveAttribute("aria-disabled", "true");
  await expect(sheets).toHaveText([names.at(-1), ...names.slice(0, -1)]);
});
