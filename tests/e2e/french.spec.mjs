import { expect, test } from "@playwright/test";
import axe from "axe-core";
import { exerciseFixture } from "./pdf-fixture.mjs";

test.use({ locale: "fr-FR" });

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });

async function audit(page) {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run({
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
    return result.violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ target }) => target),
    }));
  });
  expect(violations).toEqual([]);
}

test("follows a French browser and can switch back to English", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(
    page.getByRole("heading", { name: "Bibliothèque", exact: true }),
  ).toBeVisible();
  await expect(button(page, "Reprendre le dessin")).toBeVisible();
  const projects = page.getByRole("navigation", { name: "Projets" });
  await expect(button(projects, "Carnet sans titre")).toBeVisible();
  await expect(page.getByText("1 feuille", { exact: true })).toBeVisible();

  await button(page, "Réglages").click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  const language = settings.getByLabel("Langue");
  await expect(language).toHaveValue("system");
  await language.selectOption("en");
  await expect(
    page.getByRole("heading", { name: "Library", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await button(page, "Settings").click();
  await page
    .getByRole("dialog", { name: "Settings" })
    .getByLabel("Language")
    .selectOption("system");
  await expect(
    page.getByRole("heading", { name: "Bibliothèque", exact: true }),
  ).toBeVisible();
});

for (const colorScheme of ["light", "dark"]) {
  test(`the French library, tree and exercise picker pass WCAG AA checks in ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await button(page, "Reprendre le dessin").waitFor();
    await audit(page);

    await button(page, "Reprendre le dessin").click();
    await page.getByTestId("import-file").setInputFiles({
      name: "cours1.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await exerciseFixture()),
    });
    const dialog = page.getByRole("dialog", {
      name: "Importer depuis un PDF",
    });
    await expect(
      dialog.getByRole("tab", { name: "Exercices 3" }),
    ).toBeVisible();
    await dialog.locator(".exercise-title", { hasText: "Exercice 1" }).click();
    await expect(dialog.getByRole("status").last()).toHaveText(
      "1 exercice sélectionné sur 3",
    );
    await expect(
      dialog.getByRole("img", { name: /^Aperçu recadré de/ }),
    ).toBeVisible();
    await audit(page);
    await button(dialog, "Importer 1 exercice").click();
    await expect(page.getByText("1 feuille d’exercice ajoutée.")).toBeVisible();
    await expect(page.locator(".workspace-caption")).toContainText(
      "cours1 · Exercice 1",
    );
    await audit(page);

    await button(page, "Bibliothèque Drawit").click();
    const projects = page.getByRole("navigation", { name: "Projets" });
    const toggle = projects.getByRole("button", {
      name: "Masquer les carnets de « Carnet sans titre »",
    });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(
      projects.getByRole("button", {
        name: "Ouvrir le carnet « Carnet sans titre »",
      }),
    ).toBeVisible();
    await audit(page);
  });
}
