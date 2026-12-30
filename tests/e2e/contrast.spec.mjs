import { expect, test } from "@playwright/test";
import { audit as runAudit } from "./audit.mjs";
import { confirmPdfPages, openDrawing } from "./drawing.mjs";
import { exerciseFixture } from "./pdf-fixture.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const background = (locator) =>
  locator.evaluate((node) => getComputedStyle(node).backgroundColor);

for (const colorScheme of ["dark", "light"])
  test(`the high contrast of Windows keeps the paper, the colours and the states in a ${colorScheme} theme`, async ({
    page,
    browserName,
  }) => {
    // Only Chromium imitates the colours of a real contrast theme.
    const audit = async () => {
      if (browserName === "chromium") await runAudit(page);
    };
    await page.emulateMedia({ forcedColors: "active", colorScheme });
    await openDrawing(page);
    test.skip(
      !(await page.evaluate(
        () => matchMedia("(forced-colors: active)").matches,
      )),
      "This browser has no forced colors.",
    );
    // Dark ink has to show on the sheet.
    expect(await background(page.locator(".sheet-surface"))).toBe(
      "rgb(255, 255, 255)",
    );
    await button(page, "Show tool settings").click();
    const swatches = await page
      .locator(".tool-settings .color-palette .swatch")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).backgroundColor),
      );
    expect(swatches.length).toBeGreaterThan(9);
    expect(new Set(swatches).size).toBeGreaterThan(9);

    const dock = page.locator(".dock");
    await expect(dock).toHaveCSS("outline-style", "solid");
    const [tool, other] = ["Pencil", "Eraser"].map((name) =>
      dock.getByRole("button", { name }),
    );
    const highlight = await background(tool);
    expect(highlight).not.toBe(await background(other));
    await audit();

    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    const [line, next] = [0, 1].map((n) => palette.getByRole("option").nth(n));
    expect(await background(line)).toBe(highlight);
    expect(await background(next)).not.toBe(highlight);
    await audit();
    await page.keyboard.press("Escape");

    await page.getByTestId("import-file").setInputFiles({
      name: "TD.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await exerciseFixture()),
    });
    await page.getByRole("tab", { name: "Pages 2" }).click();
    await audit();
    await confirmPdfPages(page);
    const sheets = page.locator(".sheet-row");
    await expect(sheets).toHaveCount(3);
    expect(await background(sheets.nth(1))).toBe(highlight);
    expect(await background(sheets.nth(0))).not.toBe(highlight);
  });
