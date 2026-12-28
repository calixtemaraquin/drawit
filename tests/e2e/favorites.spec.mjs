import { expect, test } from "@playwright/test";
import { goHome } from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const shelf = (page, name) =>
  page.locator(".sidebar").getByRole("navigation", { name, exact: true });

async function newBook(page, name) {
  await button(page, "New book").click();
  await page.getByRole("textbox", { name: "Book name" }).fill(name);
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText(name);
}

test("a favorite book moves to the top of the sidebar and stays there after an edit and a reload", async ({
  page,
}) => {
  await page.goto("/");
  await newBook(page, "Algebra");
  await goHome(page);
  await newBook(page, "Physics");
  await goHome(page);
  const favorites = shelf(page, "Favorites");
  await expect(favorites).toHaveCount(0);
  await button(page, "Add Algebra to favorites").click();
  await expect(button(favorites, "Open book Algebra")).toBeVisible();
  // One place per book: it leaves the list below.
  await expect(button(shelf(page, "Books"), "Open book Algebra")).toHaveCount(
    0,
  );
  await expect(button(shelf(page, "Books"), "Open book Physics")).toBeVisible();

  // The open book shows its sheets right there, and a save keeps the star.
  await button(favorites, "Open book Algebra").click();
  await button(favorites, "New sheet").click();
  await expect(favorites.locator(".sheet-list-item")).toHaveCount(2);
  await goHome(page);
  await page.reload();
  await expect(button(favorites, "Open book Algebra")).toBeVisible();

  await button(page, "Remove Algebra from favorites").click();
  await expect(favorites).toHaveCount(0);
  await expect(button(shelf(page, "Books"), "Open book Algebra")).toBeVisible();
});

test("the open book joins the favorites from the command palette", async ({
  page,
}) => {
  await page.goto("/");
  await newBook(page, "Algebra");
  const run = async (name) => {
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill(name);
    await expect(
      page.getByRole("option", { name, exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
  };
  await run("Add this book to favorites");
  await expect(
    button(shelf(page, "Favorites"), "Open book Algebra"),
  ).toBeVisible();
  await run("Remove this book from favorites");
  await expect(shelf(page, "Favorites")).toHaveCount(0);
});
