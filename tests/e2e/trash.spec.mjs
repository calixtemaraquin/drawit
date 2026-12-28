import { expect, test } from "@playwright/test";
import { goHome } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const sidebar = (page) => page.locator(".sidebar");
const trashed = (page) =>
  page.getByRole("list", { name: "Deleted books" }).getByRole("listitem");

async function newBook(page, name) {
  await button(page, "New book").click();
  await page.getByRole("textbox", { name: "Book name" }).fill(name);
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText(name);
}

// Reads or changes the stored values as another version of Drawit would.
function stored(page, days = 0) {
  return page.evaluate(async (days) => {
    const request = (operation) =>
      new Promise((resolve, reject) => {
        operation.onsuccess = () => resolve(operation.result);
        operation.onerror = () => reject(operation.error);
      });
    const db = await request(indexedDB.open("drawit"));
    try {
      const store = db
        .transaction("projects", "readwrite")
        .objectStore("projects");
      const trash = (await request(store.get("trash"))) ?? [];
      if (days)
        store.put(
          trash.map((book) => ({
            ...book,
            deletedAt: book.deletedAt - days * 86_400_000,
          })),
          "trash",
        );
      const { entries } = await request(store.get("library"));
      return {
        books: entries.map((entry) => entry.name),
        trash: trash.map((book) => book.entry.name),
        records: (await request(store.getAllKeys())).filter((key) =>
          key.startsWith("trash:"),
        ).length,
      };
    } finally {
      db.close();
    }
  }, days);
}

test("a deleted book waits in the trash and comes back whole", async ({
  page,
}) => {
  await page.goto("/");
  await newBook(page, "Algebra");
  await button(page, "New sheet").click();
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await goHome(page);
  await expect(button(sidebar(page), "Trash")).toHaveCount(0);

  // No question first: the message itself takes the deletion back.
  await button(page, "Delete Algebra").click();
  await expect(button(page, "Open Algebra")).toHaveCount(0);
  const toast = page.locator(".toast");
  await expect(toast).toContainText("Book moved to the trash.");
  await button(toast, "Restore").click();
  await expect(button(page, "Open Algebra")).toBeVisible();
  await expect(button(sidebar(page), "Trash")).toHaveCount(0);

  await button(page, "Delete Algebra").click();
  await expect(button(page, "Open Algebra")).toHaveCount(0);
  await page.reload();
  await button(sidebar(page), "Trash").click();
  await expect(
    page.getByRole("heading", { name: "Trash", exact: true }),
  ).toBeVisible();
  await expect(trashed(page)).toHaveCount(1);
  await expect(trashed(page)).toContainText("Algebra");
  await expect(trashed(page)).toContainText("2 sheets");
  await expect(trashed(page)).toContainText("30 days left");
  await button(page, "Restore Algebra").click();
  await expect(page.getByText("The trash is empty.")).toBeVisible();
  await button(sidebar(page), "Open book Algebra").click();
  await expect(
    page.getByRole("button", { name: /^Sheets \d \/ 2$/ }),
  ).toBeVisible();
});

test("a book leaves the trash for good after 30 days, or on request", async ({
  page,
}) => {
  await page.goto("/");
  for (const name of ["Algebra", "Physics", "History"]) {
    await newBook(page, name);
    await goHome(page);
    await button(page, `Delete ${name}`).click();
    await expect(button(page, `Open ${name}`)).toHaveCount(0);
  }
  await stored(page, 29);
  await page.reload();
  await button(sidebar(page), "Trash").click();
  await expect(trashed(page)).toHaveCount(3);
  await expect(trashed(page).first()).toContainText("1 day left");

  await button(page, "Delete Physics for good").click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete “Physics” for good? This cannot be undone.",
  });
  await expect(button(confirm, "Cancel")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trashed(page)).toHaveCount(3);
  await button(page, "Delete Physics for good").click();
  await button(confirm, "Delete for good").click();
  await expect(trashed(page)).toHaveCount(2);
  expect(await stored(page)).toMatchObject({
    trash: ["History", "Algebra"],
    records: 2,
  });

  await button(page, "Empty the trash").click();
  await page
    .getByRole("alertdialog", {
      name: "Delete 2 books for good? This cannot be undone.",
    })
    .getByRole("button", { name: "Empty the trash" })
    .click();
  await expect(page.getByText("The trash is empty.")).toBeVisible();
  expect(await stored(page)).toMatchObject({ trash: [], records: 0 });

  // A month later the oldest deletion is over without asking anything.
  await goHome(page);
  await newBook(page, "Latin");
  await goHome(page);
  await button(page, "Delete Latin").click();
  await expect(button(page, "Open Latin")).toHaveCount(0);
  await stored(page, 31);
  await page.reload();
  await expect(button(page, "New book")).toBeEnabled();
  await expect
    .poll(() => stored(page))
    .toMatchObject({
      trash: [],
      records: 0,
    });
  await expect(button(sidebar(page), "Trash")).toHaveCount(0);
});

test("a deleted project comes back with its books, and the trash keeps their PDFs", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "New project").click();
  await page.getByRole("textbox", { name: "Project name" }).fill("Review");
  await button(page, "Create project").click();
  await newBook(page, "Prints");
  await page.getByTestId("import-file").setInputFiles({
    name: "course.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(1)),
  });
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await goHome(page);
  await button(page, "Delete project Review").click();
  await page
    .getByRole("alertdialog", {
      name: "Delete the project “Review” and move 1 book to the trash?",
    })
    .getByRole("button", { name: "Delete project" })
    .click();
  await expect(page.getByRole("list", { name: "Projects" })).toHaveCount(0);
  const cleanup = () =>
    page.evaluate(async () => {
      const { collectUnusedAssets } = await import("/src/storage.ts");
      return collectUnusedAssets();
    });
  expect(await cleanup()).toBe(0);

  await button(sidebar(page), "Trash").click();
  await button(page, "Restore Prints").click();
  await expect(page.getByText("The trash is empty.")).toBeVisible();
  await expect(button(sidebar(page), "Review")).toBeVisible();
  await button(sidebar(page), "Open book Prints").click();
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Find in PDF/ }),
  ).toBeVisible();

  await goHome(page);
  await button(page, "Manage Review").click();
  await button(page, "Delete Prints").click();
  await button(sidebar(page), "Trash").click();
  await button(page, "Delete Prints for good").click();
  await button(page, "Delete for good").click();
  await expect(page.getByText("The trash is empty.")).toBeVisible();
  expect(await cleanup()).toBeGreaterThan(0);
});
