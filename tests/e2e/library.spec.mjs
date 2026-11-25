import { expect, test } from "@playwright/test";
import { pdfFixture } from "./pdf-fixture.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: true });

test("a single project shows books, five custom shortcuts and working sheet and import actions", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("drawit.shortcuts", '{"pencil":"J"}'),
  );
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Books" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Projects" })).toHaveCount(0);
  const hints = page.getByRole("list", { name: "Drawing shortcuts" });
  await expect(hints.getByRole("listitem")).toHaveCount(5);
  await expect(hints.getByText("J", { exact: true })).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Import a file").click();
  await chooser;
  await button(page, "New sheet").click();
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
});

test("project previews show the recent sheet, open a sole book directly and keep book management accessible", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Organize library").click();
  await button(page, "New project").click();
  await page.getByRole("textbox", { name: "Project name" }).fill("Review");
  await button(page, "Create project").click();
  await button(page, "New book").click();
  await page.getByRole("textbox", { name: "Book name" }).fill("Prints");
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText("Prints");
  await page.getByTestId("import-file").setInputFiles({
    name: "layouts.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(1)),
  });
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  const home = () => button(page, "Drawit library").click();
  await home();
  const projects = page.getByRole("list", { name: "Projects" });
  await projects.getByRole("button", { name: /^Open (?!Review)/ }).click();
  await expect(page.locator("button.book-title")).toHaveText("Untitled book");
  await home();
  const review = button(page, "Open Review");
  const image = review.locator("img");
  await expect(image).toHaveAttribute("alt", "Preview of layouts · 1");
  expect(
    await image.evaluate(async (image) => {
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      return ctx
        .getImageData(0, 0, canvas.width, canvas.height)
        .data.some((channel, i) => i % 4 !== 3 && channel < 200);
    }),
  ).toBe(true);
  await review.click();
  await expect(page.locator("button.book-title")).toHaveText("Prints");
  await home();
  await button(page, "Manage Review").click();
  await expect(button(page, "New book")).toBeVisible();
  await button(page, "New book").click();
  await page.getByRole("textbox", { name: "Book name" }).fill("Proofs");
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText("Proofs");
  await home();
  await expect(review.locator("img")).toHaveAttribute(
    "alt",
    "Preview of Sheet 1",
  );
  await review.click();
  await expect(button(page, "Open Prints")).toBeVisible();
  await expect(button(page, "Open Proofs")).toBeVisible();

  await home();
  const index = page.getByRole("navigation", { name: "Projects", exact: true });
  const reviewInIndex = button(index, "Review");
  await reviewInIndex.click();
  await expect(reviewInIndex).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Review", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const location = page.getByRole("navigation", {
    name: "Location",
    exact: true,
  });
  await button(location, "Library").click();
  await expect(
    page.getByRole("heading", { name: "Library", exact: true }),
  ).toBeVisible();
});
