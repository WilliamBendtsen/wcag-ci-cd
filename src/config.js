import { readFile } from "node:fs/promises";
import { parse } from "yaml";

export const IMPACTS = ["minor", "moderate", "serious", "critical"];
const TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function checkObject(value, label, allowedKeys) {
  requireValue(
    value !== null && typeof value === "object" && !Array.isArray(value),
    `${label} needs to be an object.`,
  );
  for (const key of Object.keys(value)) {
    requireValue(
      allowedKeys.includes(key),
      `${label}: unknown field "${key}".`,
    );
  }
}

function isText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function validateConfig(raw) {
  checkObject(raw, "Configuration", [
    "baseUrl",
    "timeoutMs",
    "tags",
    "failOn",
    "targets",
    "exceptions",
  ]);

  requireValue(
    isText(raw.baseUrl),
    "baseUrl must be a text with an HTTP(S) address",
  );

  const base = new URL(raw.baseUrl);

  requireValue(
    ["http:", "https:"].includes(base.protocol),
    "baseUrl must use HTTP(S).",
  );

  requireValue(
    !base.username && !base.password,
    "Do not put credentials in baseUrl",
  );

  requireValue(
    base.pathname === "/" && !base.search && !base.hash,
    "baseUrl must be without path, query, and hash. Use targets.path for the site.",
  );

  const config = {
    timeoutMs: 10000,
    tags: [...TAGS],
    failOn: [...IMPACTS],
    exceptions: [],
    ...raw,
    baseUrl: base.origin,
  };

  requireValue(
    Number.isInteger(config.timeoutMs) &&
      config.timeoutMs >= 100 &&
      config.timeoutMs <= 120000,
    "timeoutMs must be a whole number from 100 to 120000.",
  );

  for (const [name, allowed] of [
    ["tags", TAGS],
    ["failOn", IMPACTS],
  ]) {
    const values = config[name];

    requireValue(Array.isArray(values), `${name} must be a list.`);

    requireValue(
      values.every((value) => allowed.includes(value)),
      `${name} has an unknown value.`,
    );

    requireValue(
      new Set(values).size === values.length,
      `${name} has duplicates.`,
    );
  }

  requireValue(config.tags.length > 0, "tags must not be empty.");

  requireValue(
    Array.isArray(config.targets) && config.targets.length > 0,
    "targets must be a list with at least one target.",
  );

  const ids = new Set();
  for (const target of config.targets) {
    checkObject(target, "Target", [
      "id",
      "path",
      "readySelector",
      "steps",
      "warnOnly",
    ]);
    requireValue(isText(target.id), "Every target needs an id.");
    requireValue(
      !ids.has(target.id),
      `Target-id "${target.id}" is used multiple times.`,
    );
    ids.add(target.id);
    requireValue(
      isText(target.path) &&
        target.path.startsWith("/") &&
        new URL(target.path, base).origin === base.origin,
      `Target ${target.id}: path must be a path from the same origin, e.g. /contact.`,
    );
    requireValue(
      isText(target.readySelector),
      `Target ${target.id} missing readySelector.`,
    );
    requireValue(
      target.warnOnly === undefined || typeof target.warnOnly === "boolean",
      `Target ${target.id}: warnOnly must be true or false.`,
    );
    requireValue(
      target.steps === undefined || Array.isArray(target.steps),
      "steps must be a list.",
    );

    for (const step of target.steps ?? []) {
      checkObject(step, "Step", ["action", "selector", "value"]);
      requireValue(
        ["click", "fill", "waitFor"].includes(step.action),
        "Unknown action in steps.",
      );
      requireValue(isText(step.selector), "A step must have a selector.");
      if (step.action === "fill") {
        requireValue(
          typeof step.value === "string",
          "fill requires a text in value.",
        );
      } else {
        requireValue(step.value === undefined, "value is only used with fill.");
      }
    }
  }

  requireValue(Array.isArray(config.exceptions), "exceptions must be a list.");

  for (const exception of config.exceptions) {
    checkObject(exception, "Exception", ["rule", "target", "reason"]);
    requireValue(isText(exception.rule), "Every exception needs a rule.");
    requireValue(
      isText(exception.reason),
      `Exception for ${exception.rule}: a reason is required.`,
    );
    requireValue(
      exception.target === undefined || ids.has(exception.target),
      `Exception for ${exception.rule}: unknown target "${exception.target}".`,
    );
  }

  return config;
}

export async function loadConfig(filePath) {
  const text = await readFile(filePath, "utf8");
  let raw;
  try {
    raw = parse(text);
  } catch (error) {
    throw new Error(`YAML could not be read: ${error.message}`);
  }
  return validateConfig(raw);
}
