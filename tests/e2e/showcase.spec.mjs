import { expect, test } from "@playwright/test";
import { audit } from "./audit.mjs";

const PAGES = {
  fr: { open: "Ouvrir Drawit", other: "English", exercise: "Exercice" },
  en: { open: "Open Drawit", other: "Français", exercise: "Exercise" },
};

for (const [language, { open, other, exercise }] of Object.entries(PAGES)) {
  const address = `/${language}/index.html`;
  const sheet = (page, number) =>
    page.getByRole("img", { name: new RegExp(`${exercise} ${number}`, "i") });

  test(`${language}: the exercise picked on the paper is the one on the sheet`, async ({
    page,
  }) => {
    await page.goto(address);
    await expect(sheet(page, 1)).toBeVisible();
    await page.getByRole("radio", { name: `${exercise} 1` }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(sheet(page, 2)).toBeVisible();
    await expect(sheet(page, 1)).toBeHidden();
    await page.getByText(new RegExp(`^${exercise} 3`)).click();
    await expect(sheet(page, 3)).toBeVisible();
    await expect(page.locator(".sheets img:visible")).toHaveCount(1);
  });

  test(`${language}: every picture loads and every link of the site leads somewhere`, async ({
    page,
  }) => {
    await page.goto(address);
    await page.locator(".tools img").scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.images].every((image) => image.naturalWidth > 0),
        ),
      )
      .toBe(true);
    const lost = await page.evaluate(() =>
      [...document.querySelectorAll('a[href^="#"]')]
        .filter((link) => !document.querySelector(link.getAttribute("href")))
        .map((link) => link.href),
    );
    expect(lost).toEqual([]);
    await page.getByRole("link", { name: other, exact: true }).click();
    await expect(page.locator("html")).not.toHaveAttribute("lang", language);
    await page.goBack();
    await page.getByRole("link", { name: open, exact: true }).first().click();
    await expect(page.locator(".library-home")).toBeVisible();
  });

  for (const [size, viewport] of [
    ["a desk", { width: 1280, height: 800 }],
    ["a tablet", { width: 820, height: 1180 }],
    ["a small phone", { width: 320, height: 568 }],
  ])
    test(`${language}: accessible and without sideways scrolling on ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(address);
      await audit(page);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
    });
}
