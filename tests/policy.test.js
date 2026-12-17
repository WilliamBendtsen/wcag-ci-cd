import test from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/policy.js";

test("Exit 0 - No findings and no technical errors", () => {
  assert.equal(summarize([], [], [], ["serious"]).exitCode, 0);
});

test("Exit 1 - A finding that blocks", () => {
  const findings = [{ impact: "serious" }];
  assert.equal(summarize(findings, [], [], ["serious"]).exitCode, 1);
});

test("Exit 2 - A technical error takes priority over a finding", () => {
  const findings = [{ impact: "serious" }];
  const errors = [{ message: "The page could not be loaded" }];
  assert.equal(summarize(findings, [], errors, ["serious"]).exitCode, 2);
});

test("Exit 0 - A non-blocking finding is still counted", () => {
  const summary = summarize([{ impact: "minor" }], [], [], ["serious"]);
  assert.equal(summary.exitCode, 0);
  assert.equal(summary.findings, 1);
  assert.equal(summary.blocking, 0);
});

test("Exit 0 - Manual review items are shown but don't block in our policy", () => {
  const summary = summarize([], [{ ruleId: "example" }], [], ["serious"]);
  assert.equal(summary.exitCode, 0);
  assert.equal(summary.manualReview, 1);
});

test("Exit 1 - A finding with unknown severity blocks", () => {
  assert.equal(summarize([{ impact: "unknown" }], [], [], []).exitCode, 1);
});

test("Exit 0 - A finding on a warnOnly target does not block", () => {
  const findings = [{ impact: "critical", warnOnly: true }];
  const summary = summarize(findings, [], [], ["critical"]);
  assert.equal(summary.exitCode, 0);
  assert.equal(summary.findings, 1);
  assert.equal(summary.blocking, 0);
});

test("Exit 0 - A serious finding with an exception does not block", () => {
  const findings = [{ impact: "serious", exception: "Approved until Q2" }];
  const summary = summarize(findings, [], [], ["serious"]);
  assert.equal(summary.exitCode, 0);
  assert.equal(summary.blocking, 0);
});

test("Exit 1 - A serious finding without an exception still blocks", () => {
  const findings = [
    { impact: "serious", exception: "Approved until Q2" },
    { impact: "serious", exception: null },
  ];
  assert.equal(summarize(findings, [], [], ["serious"]).blocking, 1);
});
