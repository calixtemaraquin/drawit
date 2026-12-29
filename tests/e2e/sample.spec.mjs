import { expect, test } from "@playwright/test";
import { downloadDrawing, goHome } from "./drawing.mjs";

test("a newcomer opens an exercise already started, from the home page", async ({
  page,
}) => {
  await page.goto("/");
  const start = page.getByRole("button", { name: "Try with an exercise" });
  await start.click();
  await expect(page.locator("button.sheet-title")).toContainText(
    "Problem set 4 · Exercise 1",
  );
  const book = JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
  expect(book.name).toBe("📐 Calculus, set 4");
  expect(book.pages).toHaveLength(1);
  const [statement, highlight, answer, curve, hint] =
    book.pages[0].json.objects;
  // Cut out of a PDF by the detection, like the exercises people import.
  expect(statement.label).toBe("Exercise 1 (4 points)");
  expect(statement.statement).toContain("Find the minimum of f.");
  expect(answer.latex).toContain("x = 3");
  expect(curve.solid.shape).toBe("curve");
  expect(hint.text).toContain("Your turn");
  // The highlighter covers the end of the equation, not what is around it.
  const middle = (object) =>
    object.top + (object.height * (object.scaleY ?? 1)) / 2;
  expect(Math.abs(middle(highlight) - middle(answer))).toBeLessThan(2);
  const right = answer.left + answer.width * answer.scaleX;
  expect(highlight.left + highlight.width).toBeGreaterThan(right);
  expect(highlight.left + highlight.width).toBeLessThan(right + 40);

  await goHome(page);
  await expect(page.getByRole("button", { name: "New book" })).toBeVisible();
  await expect(start).toHaveCount(0);
});
