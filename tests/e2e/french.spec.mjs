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

test("the export menu and a deleted sheet speak French, without keys to press", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".book-pick").click();
  await button(page, "Exporter").click();
  await expect(
    page.getByRole("button", { name: /^Carnet en PDF/ }),
  ).toHaveAccessibleName(/PDF image · Toutes les feuilles sont aplaties$/);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Shift+Backspace");
  await expect(
    page.getByText("Feuille supprimée. Annuler la fait revenir."),
  ).toBeVisible();
});

test("follows a French browser and can switch back to English", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(
    page.getByRole("heading", { name: "Accueil", exact: true }),
  ).toBeVisible();
  const books = page.getByRole("navigation", { name: "Carnets" });
  await expect(
    button(books, "Ouvrir le carnet « Carnet sans titre »"),
  ).toBeVisible();
  await expect(page.getByText("1 feuille", { exact: true })).toBeVisible();

  await button(page, "Réglages").click();
  const settings = page.getByRole("dialog", { name: "Réglages" });
  const language = settings.getByLabel("Langue");
  await expect(language).toHaveValue("system");
  await language.selectOption("en");
  await expect(
    page.getByRole("heading", { name: "Home", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await button(page, "Settings").click();
  await page
    .getByRole("dialog", { name: "Settings" })
    .getByLabel("Language")
    .selectOption("system");
  await expect(
    page.getByRole("heading", { name: "Accueil", exact: true }),
  ).toBeVisible();
});

for (const colorScheme of ["light", "dark"]) {
  test(`the French library, tree and exercise picker pass WCAG AA checks in ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await page.locator(".book-pick").waitFor();
    await audit(page);

    await page.locator(".book-pick").click();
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
    await expect(page.locator("button.sheet-title")).toContainText(
      "cours1 · Exercice 1",
    );
    await audit(page);

    // Projects only show once there are two of them.
    await button(page, "Accueil").click();
    await button(page, "Nouveau projet").click();
    await page.getByRole("textbox", { name: "Nom du projet" }).fill("Maths");
    await button(page, "Créer le projet").click();
    const projects = page.getByRole("navigation", { name: "Projets" });
    const toggle = projects.getByRole("button", {
      name: "Masquer les carnets de « Mes carnets »",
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
