import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function severityLabel(finding, failOn) {
  if (finding.warnOnly) return " (warning only)";
  if (!failOn || finding.impact === "unknown") return "";
  return failOn.includes(finding.impact) ? "" : " (does not block)";
}

function findingList(findings, failOn = null) {
  if (findings.length === 0) return "<p>No items in this category.</p>";

  return `<ol>${findings
    .map(
      (finding) => `
    <li>
      <h3>${escapeHtml(finding.title)}</h3>
      <p>Target: ${escapeHtml(finding.targetId)}.
         Rule: ${escapeHtml(finding.ruleId)}.
         Severity: ${escapeHtml(finding.impact)}${severityLabel(finding, failOn)}.</p>
      <p>Selector: <code>${escapeHtml(JSON.stringify(finding.selectors))}</code></p>
      ${finding.exception ? `<p>Exception, does not block: ${escapeHtml(finding.exception)}</p>` : ""}
      <pre>${escapeHtml(finding.html)}</pre>
      <pre>${escapeHtml(finding.explanation)}</pre>
      <p> The rule's documentation: ${escapeHtml(finding.helpUrl)}</p>
    </li>`,
    )
    .join("")}</ol>`;
}

export async function writeReports(result, outputDir, failOn = []) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(
    join(outputDir, "results.json"),
    JSON.stringify(result, null, 2),
    "utf8",
  );

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Accessibility report</title>
  <style>
    body { font: 1rem/1.6 system-ui; color: #111; background: #fff; }
    main { max-width: 60rem; margin: 2rem auto; padding: 1rem; }
    pre, code { white-space: pre-wrap; overflow-wrap: anywhere; }
    li { margin-bottom: 2rem; }
  </style>
</head>
<body>
<main>
  <h1>Accessibility report</h1>
  <p>Status: <strong>${escapeHtml(result.summary.status)}</strong></p>
  <p>Findings that block: ${result.summary.blocking}.
     Needs manual review: ${result.summary.manualReview}.
     Technical errors: ${result.summary.errors}.</p>
  <p>A passed policy is not equal to a full assessment of WCAG conformance.</p>
  <h2>Scanned targets</h2>
  <ul>${result.targets
    .map(
      (target) => `
    <li>${escapeHtml(target.id)}: ${escapeHtml(target.status)} - ${escapeHtml(target.url)}</li>
  `,
    )
    .join("")}</ul>
  <h2>Findings</h2>
  ${findingList(result.findings, failOn)}
  <h2>For manual review</h2>
  ${findingList(result.incomplete)}
  <h2>Technical errors</h2>
  <ul>${result.errors
    .map(
      (error) => `
    <li>${escapeHtml(error.targetId ?? "Run")}: ${escapeHtml(error.message)}</li>
  `,
    )
    .join("")}</ul>
  <p>Generated: ${escapeHtml(result.generatedAt)}.</p>
</main>
</body>
</html>`;

  await writeFile(join(outputDir, "index.html"), html, "utf8");
}
