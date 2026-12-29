import { expect, test } from "@playwright/test";
import axe from "axe-core";
import {
  confirmPdfPages,
  downloadDrawing,
  goHome,
  openDrawing,
  renderPdfFirstPage,
  resume,
} from "./drawing.mjs";
import { exerciseFixture } from "./pdf-fixture.mjs";

const theme = (page) => page.locator("html");
const search = (page) =>
  page.getByRole("combobox", { name: "Search commands" });
const choose = async (page, name, key = "Control+k") => {
  await page.keyboard.press(key);
  await search(page).fill(name);
  await search(page).press("Enter");
};

async function audit(page) {
  // A tooltip caught while it fades in has no contrast yet.
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  await page.addScriptTag({ content: axe.source });
  const accessibility = await page.evaluate(async () => {
    const result = await window.axe.run({
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
    return result.violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ target, failureSummary }) => ({
        target,
        failureSummary,
      })),
    }));
  });
  expect(accessibility).toEqual([]);
}

function luminance(rgb) {
  return rgb
    .match(/[\d.]+/g)
    .slice(0, 3)
    .reduce((sum, channel, index) => {
      const value = Number(channel) / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][index] *
          (value < 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
}

async function auditIcon(icon, surface) {
  const foreground = luminance(
    await icon.evaluate((node) => getComputedStyle(node).color),
  );
  const background = luminance(
    await surface.evaluate((node) => getComputedStyle(node).backgroundColor),
  );
  expect(
    (Math.max(foreground, background) + 0.05) /
      (Math.min(foreground, background) + 0.05),
  ).toBeGreaterThanOrEqual(3);
}

for (const colorScheme of ["light", "dark"]) {
  test(`home, studio, palette and settings meet automated WCAG AA checks in ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await expect(theme(page)).toHaveAttribute("data-theme", colorScheme);
    const launcher = page.getByRole("button", { name: "Command palette" });
    await expect(launcher).toBeVisible();
    await audit(page);
    await auditIcon(launcher.locator("svg"), launcher);
    await resume(page);
    // The empty sheet stays white paper, so its shortcut keys must too.
    const key = page.locator(".empty-canvas kbd").first();
    await expect(key).toBeVisible();
    const [text, paper] = await key.evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.color, style.backgroundColor];
    });
    const [light, dark] = [luminance(text), luminance(paper)].sort(
      (a, b) => b - a,
    );
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
    await page.getByRole("button", { name: "Show tool settings" }).click();
    await audit(page);
    await auditIcon(
      page.getByRole("button", { name: "Select (V)" }).locator("svg"),
      page.locator(".dock"),
    );
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await audit(page);
    await page.keyboard.press("Escape");
    // A command run once gives the empty palette its group titles.
    await choose(page, "Reset view");
    await page.keyboard.press("Control+k");
    await expect(page.getByText("Recent commands")).toBeVisible();
    await audit(page);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "Settings", exact: true }),
    ).toBeVisible();
    await audit(page);
  });
}

for (const colorScheme of ["light", "dark"]) {
  test(`update notice, news and sharing meet automated WCAG AA checks in ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.addInitScript(() => {
      localStorage.setItem("drawit.version", "0.4");
      Object.defineProperty(navigator, "canShare", { value: () => true });
    });
    await openDrawing(page);
    const notice = page.getByRole("complementary", { name: "What’s new" });
    await expect(notice).toBeVisible();
    await audit(page);
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await audit(page);
    await page.keyboard.press("Escape");
    await notice.getByRole("button", { name: "What’s new" }).click();
    await expect(
      page.getByRole("dialog", { name: "What’s new" }),
    ).toBeVisible();
    await audit(page);
  });
}

for (const colorScheme of ["light", "dark"]) {
  test(`selection bar, contents, found sheets and trash meet automated WCAG AA checks in ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await openDrawing(page);
    await page.getByTestId("import-file").setInputFiles({
      name: "TD.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await exerciseFixture()),
    });
    await page.getByRole("tab", { name: "Pages 2" }).click();
    await confirmPdfPages(page);
    await expect(page.getByText(/^Added 2 PDF sheets/)).toBeVisible();
    await page.keyboard.press("r");
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(600, 360, { steps: 4 });
    await page.mouse.up();
    const bar = page.getByRole("toolbar", { name: "Selection" });
    await bar.getByRole("button", { name: "Align", exact: true }).click();
    await audit(page);
    await bar.getByRole("button", { name: "Lock" }).click();
    await audit(page);
    await page.getByRole("tab", { name: "Contents" }).click();
    await expect(page.locator(".outline .side-row")).toHaveCount(3);
    await audit(page);
    await goHome(page);
    await page.keyboard.press("Control+k");
    await search(page).fill("compute");
    await expect(page.locator(".found-text")).toHaveCount(2);
    await audit(page);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Delete Untitled book" }).click();
    await page.getByRole("button", { name: "Trash", exact: true }).click();
    await page.getByRole("button", { name: "Empty the trash" }).click();
    await audit(page);
  });
}

test("follows the system, remembers an explicit theme and leaves PNG and PDF pixels unchanged", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openDrawing(page);
  await choose(page, "Try with an exercise");
  await expect(page.locator("button.sheet-title")).toContainText(
    "Problem set 4",
  );
  await expect(page.locator(".sheet-surface")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  const lightPng = await downloadDrawing(page, "Current sheet as PNG");
  const lightPdf = await downloadDrawing(page, /^Book as PDF/);
  await choose(page, "dark theme", "Meta+k");
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".sheet-surface")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  expect(await downloadDrawing(page, "Current sheet as PNG")).toEqual(lightPng);
  const darkPdf = await downloadDrawing(page, /^Book as PDF/);
  // WebKit draws a line of text askew once in a while: a real difference stays.
  await expect(async () =>
    expect(await renderPdfFirstPage(page, darkPdf)).toEqual(
      await renderPdfFirstPage(page, lightPdf),
    ),
  ).toPass({ timeout: 15000 });
  await page.reload();
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  // The theme comes first; the keyboard answers once the title has the focus.
  await expect(page.getByRole("heading", { name: "Home" })).toBeFocused();
  await choose(page, "follow system");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
});

test("fuzzy palette navigates with the keyboard and opens a sheet by name", async ({
  page,
}) => {
  await openDrawing(page);
  await page.keyboard.press("Control+Enter");
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  await choose(page, "rename sheet");
  await expect(page.getByRole("textbox", { name: "Sheet name" })).toBeFocused();
  await page
    .getByRole("textbox", { name: "Sheet name" })
    .fill("Field sketches");
  await page.keyboard.press("Enter");

  await page.keyboard.press("Control+k");
  await expect(search(page)).toBeFocused();
  await search(page).fill("open sheet");
  await search(page).press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toContainText(
    "Field sketches",
  );
  await search(page).press("ArrowUp");
  await search(page).press("Enter");
  await expect(
    page.getByRole("button", { name: "Sheets 1 / 2" }),
  ).toBeVisible();
  await choose(page, "flsk");
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();

  await page.keyboard.press("Control+k");
  await search(page).fill("exppdf");
  await expect(page.getByRole("option", { selected: true })).toContainText(
    "Export book as PDF",
  );
  await search(page).press("Escape");
  await expect(search(page)).toHaveCount(0);
});

test("custom shortcuts reject conflicts and reserved keys, persist and appear in help and the palette", async ({
  page,
}) => {
  await openDrawing(page);
  await choose(page, "shortcut settings");
  const pencil = page.getByRole("button", {
    name: "Change shortcut for Pencil",
  });
  await pencil.click();
  await pencil.press("e");
  await expect(page.getByRole("alert")).toHaveText(
    "This shortcut is already assigned to Eraser.",
  );
  await pencil.press("Control+c");
  await expect(page.getByRole("alert")).toHaveText(
    "This shortcut is already assigned to Copy selection.",
  );
  await expect(
    page.getByText("Ctrl+C · Reserved", { exact: true }),
  ).toBeVisible();
  await pencil.press("j");
  await expect(pencil).toHaveText("J");
  await page.getByRole("button", { name: "Close shortcut settings" }).click();
  await page.keyboard.press("v");
  await page.keyboard.press("j");
  await expect(
    page.getByRole("button", { name: "Pencil (J)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("?");
  await expect(
    page
      .getByRole("dialog", { name: "Keyboard shortcuts" })
      .locator(".shortcut-list > div")
      .filter({ hasText: "Pencil" }),
  ).toContainText("J");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await search(page).fill("pencil");
  await expect(
    page.getByRole("option", { name: "Pencil J", exact: true }),
  ).toBeVisible();

  await page.reload();
  await resume(page);
  await expect(page.getByRole("button", { name: "Pencil (J)" })).toBeVisible();
  await choose(page, "shortcut settings");
  await page.getByRole("button", { name: "Reset shortcut for Pencil" }).click();
  await expect(pencil).toHaveText("B");
  await pencil.click();
  await pencil.press("j");
  await page.getByRole("button", { name: "Reset all shortcuts" }).click();
  await expect(pencil).toHaveText("B");
});

test("the left-handed mode swaps the sidebar and the tool settings, and is remembered", async ({
  page,
}) => {
  await openDrawing(page);
  await page.getByRole("button", { name: "Show tool settings" }).click();
  const sidebar = page.locator(".sidebar");
  const card = page.getByRole("region", { name: "Tool settings" });
  const sheet = page.locator(".sheet-surface");
  const middle = async (locator) => {
    const box = await locator.boundingBox();
    return box.x + box.width / 2;
  };
  expect(await middle(sidebar)).toBeLessThan(await middle(sheet));
  expect(await middle(card)).toBeGreaterThan(await middle(sheet));

  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("checkbox", { name: "Left-handed mode" }).check();
  await page.keyboard.press("Escape");
  const swapped = async () => {
    const [bar, tools, paper] = await Promise.all(
      [sidebar, card, sheet].map((locator) => locator.boundingBox()),
    );
    expect(tools.x + tools.width).toBeLessThanOrEqual(paper.x);
    expect(paper.x + paper.width).toBeLessThanOrEqual(bar.x);
    expect(bar.x + bar.width).toBe(page.viewportSize().width);
  };
  await swapped();

  await page.reload();
  await resume(page);
  await page.getByRole("button", { name: "Show tool settings" }).click();
  await swapped();

  // On a narrow window the sidebar is a drawer: it comes from the same side.
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("button", { name: "Show sidebar" }).click();
  const drawer = await sidebar.boundingBox();
  expect(drawer.x + drawer.width).toBe(390);
});
