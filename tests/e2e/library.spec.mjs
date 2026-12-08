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

test("deletes the open book including its sheets only after confirmation", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "Resume drawing").click();
  await page.locator(".book-title").click();
  await page.getByLabel("Book name").fill("Disposable");
  await page.getByLabel("Book name").press("Enter");
  await page.keyboard.press("Control+Enter");
  const sheets = button(page, "Sheets 2 / 2");
  await sheets.click();
  await button(page, "Delete book").click();
  const confirmation = page.getByRole("dialog", { name: "Delete book" });
  await expect(confirmation).toContainText("Disposable");
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(sheets).toBeVisible();
  await button(page, "Delete book").click();
  await button(confirmation, "Delete book").click();
  await expect(button(page, "Sheets 1 / 1")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("list", { name: "Books" }).getByRole("listitem"),
  ).toHaveCount(1);
  await expect(button(page, "Open Disposable")).toHaveCount(0);
});

test("a whole project and its books are deleted after an are-you-sure confirmation", async ({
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
  await button(page, "Drawit library").click();
  const projects = page.getByRole("list", { name: "Projects" });
  await expect(projects.getByRole("listitem")).toHaveCount(2);

  const trash = button(page, "Delete project Review");
  const confirm = page.getByRole("alertdialog", {
    name: "Delete the project “Review” and 1 book? This cannot be undone.",
  });
  await trash.click();
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(projects.getByRole("listitem")).toHaveCount(2);

  // Prints is the open book: Drawit opens another project's book first.
  await trash.click();
  await confirm.getByRole("button", { name: "Delete project" }).click();
  await expect(
    page.getByText("Project deleted from this device."),
  ).toBeVisible();
  await expect(page.getByRole("list", { name: "Projects" })).toHaveCount(0);
  await expect(button(page, "Open Prints")).toHaveCount(0);
  await expect(button(page, "Open Untitled book")).toBeVisible();
  await page.reload();
  await expect(button(page, "Open Untitled book")).toBeVisible();
  await expect(button(page, "Open Prints")).toHaveCount(0);
});

test("recent books open in one step from the palette inside a book and from the library", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Add a project").click();
  await page.getByRole("textbox", { name: "Project name" }).fill("Review");
  await button(page, "Create project").click();
  for (const name of ["Prints", "Proofs"]) {
    if (name === "Proofs") await button(page, "Books").click();
    await button(page, "New book").click();
    await page.getByRole("textbox", { name: "Book name" }).fill(name);
    await button(page, "Create book").click();
    await expect(page.locator("button.book-title")).toHaveText(name);
  }

  // Inside a book, an empty palette starts with the other books, latest first.
  const options = page.getByRole("option");
  await page.keyboard.press("Control+k");
  await expect(options.first()).toHaveText(/^Open book: Prints/);
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await expect(options.nth(1)).toHaveText(/^Open book: Untitled book/);
  await page.keyboard.press("Enter");
  await expect(page.locator("button.book-title")).toHaveText("Prints");

  // The command run last comes back right after the books.
  await page.keyboard.press("Control+k");
  await page
    .getByRole("combobox", { name: "Search commands" })
    .fill("grid display");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Control+k");
  await expect(options.nth(2)).toHaveText(/^Toggle grid display/);
  await page.keyboard.press("Escape");

  await button(page, "Drawit library").click();
  const recents = page.getByRole("region", { name: "Recent" });
  await expect(recents.getByRole("listitem")).toHaveCount(3);
  // Recent means edited last: Proofs was created after Prints.
  await expect(recents.getByRole("button").first()).toHaveText(
    "Proofs Review · now",
  );
  await recents.getByRole("button", { name: /^Proofs/ }).click();
  await expect(page.locator("button.book-title")).toHaveText("Proofs");
});
