import test from "node:test";
import assert from "node:assert/strict";
import { validateConfig } from "../src/config.js";

const base = {
  baseUrl: "http://127.0.0.1:4173",
  targets: [{ id: "campaign", path: "/campaign", readySelector: "main h1" }],
};

test("An exception with a rule and a reason is accepted", () => {
  const config = validateConfig({
    ...base,
    exceptions: [{ rule: "color-contrast", reason: "Approved until Q2" }],
  });
  assert.equal(config.exceptions.length, 1);
});

test("An exception without a reason is rejected", () => {
  assert.throws(
    () =>
      validateConfig({ ...base, exceptions: [{ rule: "color-contrast" }] }),
    /a reason is required/,
  );
});

test("An exception for an unknown target is rejected", () => {
  assert.throws(
    () =>
      validateConfig({
        ...base,
        exceptions: [
          { rule: "color-contrast", target: "nope", reason: "Approved" },
        ],
      }),
    /unknown target/,
  );
});
