import { test, expect } from "@playwright/test";

test("recovers two books and their images after damage to the library index", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Open Untitled book", exact: true })
    .waitFor();
  const recovered = await page.evaluate(async () => {
    const {
      loadStoredLibrary,
      createStoredProject,
      storeProject,
      selectStoredProject,
    } = await import("/src/storage.ts");
    const first = await loadStoredLibrary(null);
    const image =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    first.project.pages[0].document = {
      src: image,
      filename: "fixture.png",
      pageNumber: 1,
    };
    await storeProject(first.project, first.version, Date.now());
    await createStoredProject(
      { ...first.project, name: "Second" },
      first.version.folderId,
    );
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("drawit");
      req.onsuccess = () => resolve(req.result);
    });
    const damage = db.transaction("projects", "readwrite");
    damage.objectStore("projects").put({ damaged: true }, "library");
    await new Promise((resolve) => (damage.oncomplete = resolve));
    const restored = await loadStoredLibrary(null);
    const books = [];
    for (const entry of restored.entries) {
      const book = await selectStoredProject(entry.id);
      books.push(book.project.pages[0].document.src === image);
    }
    const preserved = await new Promise((resolve) => {
      const req = db
        .transaction("projects")
        .objectStore("projects")
        .get("library-before-repair");
      req.onsuccess = () => resolve(req.result);
    });
    db.close();
    return { books, preserved, repaired: restored.repaired };
  });
  expect(recovered).toEqual({
    books: [true, true],
    preserved: { damaged: true },
    repaired: true,
  });
});

test("offers retry and preserves the index when no book can be read", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Open Untitled book", exact: true })
    .waitFor();
  // Damage the fixture while the app is closed so an in-flight autosave cannot repair it.
  await page.goto("/favicon.svg");
  await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("drawit");
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction("projects", "readwrite");
    const store = tx.objectStore("projects");
    const index = store.get("library");
    index.onsuccess = () => {
      store.put({ broken: true }, "project:" + index.result.activeId);
    };
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  });
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Could not read the library",
  );
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  const record = await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("drawit");
      req.onsuccess = () => resolve(req.result);
    });
    const store = db.transaction("projects").objectStore("projects");
    const entries = await new Promise((resolve) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
    });
    db.close();
    return entries.some((value) => value?.broken === true);
  });
  expect(record).toBe(true);
});
