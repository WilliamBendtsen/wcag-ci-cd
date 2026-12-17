# wcag-ci-cd

An accessibility check that runs on pull requests. It opens each page in
Chromium with Playwright, runs axe-core against the WCAG 2.0, 2.1 and 2.2
A/AA rules, and fails the check if it finds serious or critical problems.

The pages in `demo/` contain deliberate accessibility mistakes, so there is
something to find.

## Running it locally

You need Node.js 24 & Playwright installed:

```bash
npm install
npx playwright install chromium
```

Start the demo server in your terminal:

```bash
npm run demo
```

It serves the pages on
http://127.0.0.1:4173.

Then open another terminal and run the scan:

```bash
npm run scan
```

The report is written to `reports/index.html`, with the raw data in
`reports/results.json`. Both files are overwritten on every run, and the
`reports/` folder is in `.gitignore`.

The tests cover the pass/fail logic and run with:

```bash
npm test
```

## The config

Everything the scan does is set in `configs/scan.yml`:

```yaml
baseUrl: http://127.0.0.1:4173
timeoutMs: 10000
tags: [wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22a, wcag22aa]
failOn: [serious, critical]

targets:
  - id: web-app-error
    path: /web-app
    warnOnly: true
    steps:
      - action: click
        selector: "#order"
    readySelector: "#file-error"
```

`baseUrl` is the site being scanned, and each target's `path` is a page on
it. `timeoutMs` is how long the scanner waits for things to appear on the
page. `tags` picks which axe rules run. Rules that axe only tags as best
practice are left out.

`failOn` lists the severities that block. Here that is serious and critical,
so moderate and minor findings still show up in the report but don't fail
the check. If `failOn` is left out of the file, all four severities block.
A finding with unknown severity always blocks.

A target can run a few `steps` first (`click`, `fill` or `waitFor`) and wait
for a `readySelector`, so you can scan states that only show up after
interaction, like an error message. `warnOnly: true` means the target's
findings are reported but never block. The original demo pages use it so they
don't fail every pull request.

`exceptions` lets a single rule through without turning off a whole
severity. Each exception names a `rule`, optionally a `target`, and a
`reason`. Findings it matches still appear in the report with that reason,
but don't block:

```yaml
exceptions:
  - rule: color-contrast
    target: campaign
    reason: Marketing has approved the banner colours until Q2.
```

## Reading the result

The report sorts everything into three groups:

- **Findings that block**: axe violations that match `failOn`, on targets that
  aren't `warnOnly`.
- **For manual review**: things axe couldn't decide by itself. They're listed
  but never block.
- **Technical errors**: a target that couldn't be scanned at all. For example,
  the page returned an HTTP error, a selector never showed up, the page
  redirected to another site, or the browser didn't start.

The exit code is what CI acts on: 0 means the policy passed, 1 means there
are findings that block, and 2 means there was a technical error. If both
happen, it exits with 2.

A passing scan doesn't mean the site conforms to WCAG. axe only catches part
of what WCAG covers, and the rest still has to be checked by hand.

## CI

`.github/workflows/accessibility.yml` runs on pull requests that touch
`demo/`, `configs/` or the README, and it can also be started by hand. It installs
dependencies and Chromium, starts the demo server, runs `npm run scan`, and
uploads the `reports/` folder as an artifact called `accessibility-report`,
even if the scan failed.

The job log only shows the totals. To see the individual findings, including
the ones that don't block, download the artifact from the workflow run and
open `index.html`.

## Demo branches

Each scenario lives on its own branch with an open pull request against
`main`:

- `admin-panel-demo`: an admin page with many blocking findings, plus one
  item for manual review. The check fails.
- `contact-page-demo`: a contact form, scanned both empty and after it has
  been sent. The check passes.
- `severity-demo`: a newsletter page with one critical finding, which fails
  the check. Its moderate and minor findings don't block.
- `warnings-demo`: a newsletter page with only moderate and minor findings.
  The check passes, but the report lists both as not blocking.
- `exception-demo`: a campaign page with a serious contrast finding that has
  an exception for that page. The check passes, and the report shows the
  reason.
