export function summarize(findings, incomplete, errors, failOn) {
  const blocking = findings.filter((finding) => {
    if (finding.warnOnly || finding.exception) return false;
    return finding.impact === "unknown" || failOn.includes(finding.impact);
  }).length;

  let exitCode = 0;
  let status = "passed";
  if (errors.length > 0) {
    exitCode = 2;
    status = "error";
  } else if (blocking > 0) {
    exitCode = 1;
    status = "failed";
  }

  return {
    status,
    exitCode,
    findings: findings.length,
    blocking,
    manualReview: incomplete.length,
    errors: errors.length,
  };
}
