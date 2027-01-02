import { expect, test } from "@playwright/test";
import { audit } from "./audit.mjs";

const PAGES = {
  fr: {
    open: "Ouvrir Drawit",
    other: "English",
    exercise: "Exercice",
    books: [
      ["Un TD de maths", "Révisions, TD 4", "TD 4 · Exercice 1"],
      ["Un TP de physique", "TP, loi d’Ohm", "Conducteur ohmique"],
      ["Une fiche d’histoire", "Révolution française", "Les dates"],
    ],
  },
  en: {
    open: "Open Drawit",
    other: "Français",
    exercise: "Exercise",
    books: [
      ["A maths problem set", "Revision, set 4", "Problem set 4 · Exercise 1"],
      ["A physics lab", "Lab, Ohm’s law", "Resistor"],
      ["A history revision sheet", "French Revolution", "Dates"],
    ],
  },
};

for (const [language, { open, other, exercise, books }] of Object.entries(
  PAGES,
)) {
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

  test(`${language}: each example opens in Drawit, and only once`, async ({
    page,
  }) => {
    for (const [link, book, sheet] of books) {
      await page.goto(address);
      await page.getByRole("link", { name: link, exact: true }).click();
      await expect(page.locator("button.book-title")).toContainText(book);
      await expect(page.locator("button.sheet-title")).toContainText(sheet);
      await expect(page).toHaveURL(/\/$/);
    }
    // Opened from the address, a book would come back at each reload.
    await page.reload();
    await expect(page.locator(".library-home")).toBeVisible();
    for (const [, book] of books)
      await expect(
        page.locator(".sidebar").getByRole("button", { name: book }),
      ).toHaveCount(1);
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

test("an example that does not load leaves the library, and a reload tries again", async ({
  page,
}) => {
  await page.route("**/examples/*", (route) => route.abort());
  await page.goto("/?example=maths-en");
  await expect(page.getByText("Part of Drawit did not load.")).toBeVisible();
  await expect(page.locator(".library-home")).toBeVisible();
  await page.unroute("**/examples/*");
  await page.reload();
  await expect(page.locator("button.book-title")).toContainText(
    "Revision, set 4",
  );
});
