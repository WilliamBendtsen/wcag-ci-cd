import { chromium } from "playwright";
import axe from "axe-core";

function normalize(rules, targetId, warnOnly, exceptions) {
  return rules.flatMap((rule) => {
    const exception = exceptions.find(
      (item) =>
        item.rule === rule.id &&
        (item.target === undefined || item.target === targetId),
    );
    return rule.nodes.map((node) => ({
      targetId,
      warnOnly,
      ruleId: rule.id,
      impact: node.impact ?? rule.impact ?? "unknown",
      title: rule.help,
      selectors: node.target,
      html: node.html,
      explanation: node.failureSummary ?? rule.description,
      helpUrl: rule.helpUrl,
      exception: exception?.reason ?? null,
    }));
  });
}

export async function scan(config) {
  const startedAt = Date.now();
  const result = {
    generatedAt: new Date().toISOString(),
    engine: {
      name: "axe-core",
      version: axe.version,
      browser: "chromium",
      browserVersion: null,
    },
    policy: { tags: config.tags, failOn: config.failOn },
    targets: [],
    findings: [],
    incomplete: [],
    errors: [],
  };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    result.engine.browserVersion = browser.version();

    for (const target of config.targets) {
      const record = { id: target.id, url: null, status: "error" };
      result.targets.push(record);
      let page;

      try {
        const url = new URL(target.path, config.baseUrl).href;
        record.url = url;
        page = await browser.newPage({
          viewport: { width: 1280, height: 900 },
        });
        page.setDefaultTimeout(config.timeoutMs);

        const response = await page.goto(url, { waitUntil: "load" });
        if (!response || response.status() >= 400) {
          throw new Error(
            `The page responded with HTTP ${response?.status() ?? "unknown"}.`,
          );
        }

        for (const step of target.steps ?? []) {
          const element = page.locator(step.selector);
          if (step.action === "click") await element.click();
          if (step.action === "fill") await element.fill(step.value);
          if (step.action === "waitFor")
            await element.waitFor({ state: "visible" });
        }

        await page.locator(target.readySelector).waitFor({ state: "visible" });
        record.url = page.url();
        if (new URL(page.url()).origin !== new URL(config.baseUrl).origin) {
          throw new Error("The page redirected to another origin.");
        }

        await page.addScriptTag({ content: axe.source });
        const raw = await page.evaluate(async (tags) => {
          return window.axe.run(document, {
            runOnly: { type: "tag", values: tags },
          });
        }, config.tags);

        result.findings.push(...normalize(raw.violations, target.id, target.warnOnly === true, config.exceptions));
        result.incomplete.push(...normalize(raw.incomplete, target.id, target.warnOnly === true, config.exceptions));
        record.status = "completed";
      } catch (error) {
        result.errors.push({ targetId: target.id, message: error.message });
      } finally {
        if (page) await page.close();
      }
    }
  } catch (error) {
    result.errors.push({
      targetId: null,
      message: `Browser/engine: ${error.message}`,
    });
  } finally {
    if (browser) await browser.close();
  }

  result.durationMs = Date.now() - startedAt;
  return result;
}
