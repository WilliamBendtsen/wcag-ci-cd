import { chromium } from "playwright";
import axe from "axe-core";

const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4173");
  await page.locator("main h1").waitFor({ state: "visible" });

  await page.addScriptTag({ content: axe.source });

  const results = await page.evaluate(async () => {
    return window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: [
          "wcag2a",
          "wcag2aa",
          "wcag21a",
          "wcag21aa",
          "wcag22a",
          "wcag22aa",
        ],
      },
    });
  });

  for (const violation of results.violations) {
    console.log(violation.id, "-", violation.help);

    for (const node of violation.nodes) {
      console.log("  Element:", node.target);
      console.log("  Explanation:", node.failureSummary);
    }
  }

  console.log("Rules with wcag violations:", results.violations.length);

  console.log("Rules that need manual examination:", results.incomplete.length);
} finally {
  await browser.close();
}
