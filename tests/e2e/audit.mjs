import { expect } from "@playwright/test";
import axe from "axe-core";

// What axe-core can tell of WCAG 2.2 AA on the screen as it is.
export async function audit(page) {
  // A tooltip caught while it fades in has no contrast yet.
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run({
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return result.violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ target, failureSummary }) => ({
        target,
        failureSummary,
      })),
    }));
  });
  expect(violations).toEqual([]);
}
