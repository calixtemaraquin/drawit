import { test, expect } from "@playwright/test";

test("two editors preserve both edits and keep writing to the recovered book", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Resume drawing" }).waitFor();
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: "Resume drawing" }).waitFor();
  const read = async () => {
    const { loadStoredLibrary } = await import("/src/storage.ts");
    window.snapshot = await loadStoredLibrary(null);
    return window.snapshot.activeId;
  };
  const original = await page.evaluate(read);
  expect(await other.evaluate(read)).toBe(original);
  const save = async ({ name, dirty }) => {
    const { storeProject } = await import("/src/storage.ts");
    const { project, version } = window.snapshot;
    project.name = name;
    const result = await storeProject(
      project,
      version,
      dirty ? Date.now() : undefined,
    );
    return { id: version.id, count: result.index.entries.length };
  };
  await page.evaluate(save, { name: "First edit", dirty: true });
  expect(
    (await other.evaluate(save, { name: "Idle", dirty: false })).count,
  ).toBe(1);
  const copy = await other.evaluate(save, { name: "Second edit", dirty: true });
  expect(copy.count).toBe(2);
  expect(copy.id).not.toBe(original);
  expect(
    await other.evaluate(save, { name: "Second edit continued", dirty: true }),
  ).toEqual(copy);
  const names = await page.evaluate(
    async (ids) => {
      const { selectStoredProject } = await import("/src/storage.ts");
      const names = [];
      for (const id of ids)
        names.push((await selectStoredProject(id)).project.name);
      return names;
    },
    [original, copy.id],
  );
  expect(names).toEqual(["First edit", "Second edit continued"]);
});
