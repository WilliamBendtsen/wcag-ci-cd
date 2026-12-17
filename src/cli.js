import { parseArgs } from "node:util";
import { resolve } from "node:path";
import { loadConfig } from "./config.js";
import { scan } from "./scanner.js";
import { summarize } from "./policy.js";
import { writeReports } from "./report.js";

let outputDir = resolve("reports");
let result;
let failOn = [];

try {
  const { values } = parseArgs({
    options: {
      config: { type: "string", default: "configs/scan.yml" },
      output: { type: "string", default: "reports" },
      help: { type: "boolean", default: false },
    },
  });

  if (values.help) {
    console.log("node src/cli.js --config configs/scan.yml --output reports");
    console.log(
      "Exit codes: 0 = passed policy, 1 = findings that block, 2 = technical errors.",
    );
  } else {
    outputDir = resolve(values.output);
    const config = await loadConfig(resolve(values.config));
    console.log(
      `Investigating ${config.targets.length} targets on ${config.baseUrl}`,
    );
    failOn = config.failOn;
    result = await scan(config);
    result.summary = summarize(
      result.findings,
      result.incomplete,
      result.errors,
      config.failOn,
    );
  }
} catch (error) {
  result = {
    generatedAt: new Date().toISOString(),
    durationMs: 0,
    targets: [],
    findings: [],
    incomplete: [],
    errors: [{ targetId: null, message: error.message }],
  };
  result.summary = summarize([], [], result.errors, []);
}

if (result) {
  try {
    await writeReports(result, outputDir, failOn);
    console.log(`Status: ${result.summary.status}`);
    console.log(`Findings that block: ${result.summary.blocking}`);
    console.log(`For manual review: ${result.summary.manualReview}`);
    console.log(`Technical errors: ${result.summary.errors}`);
    console.log(`Report: ${resolve(outputDir, "index.html")}`);
    process.exitCode = result.summary.exitCode;
  } catch (error) {
    console.error(`The report could not be saved: ${error.message}`);
    process.exitCode = 2;
  }
}
