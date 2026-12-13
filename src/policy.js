export function summarize(findings, incomplete, errors, failOn) {
  const blocking = findings.filter((finding) => {
    return finding.impact === "unknown" || failOn.includes(finding.impact);
  }).length;

  const exitCode = errors.length > 0 ? 2 : blocking > 0 ? 1 : 0;

  return {
    status: exitCode === 2 ? "error" : exitCode === 1 ? "failed" : "passed",
    exitCode,
    findings: findings.length,
    blocking,
    manualReview: incomplete.length,
    errors: errors.length,
  };
}
