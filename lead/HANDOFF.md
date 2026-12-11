# Hand-off plan

## Goal and working arrangement

Keep the two contract testers productive during Poland working hours while
maintaining a clear hand-off to the QA lead working US Eastern hours. Testers
will record results in the shared submission/evidence area and link every
finding to a reproducible test, request, screenshot, trace, or replay output.
They should not change application code or alert rules; fixes belong to the
development/on-call owners.

Use the team's agreed work hours and calendar for the daily overlap. Because
Poland and US Eastern time zones shift for daylight saving on different
dates, confirm the local-time overlap whenever schedules change rather than
assuming a fixed UTC offset.

## Split of remaining work

### Contract tester 1 — Recommendations and partner API

- Re-run the six-order happy path after each fix.
- Verify exactly 3 default recommendations, score range and descending
  order, purchased-item exclusion, product/reason fields, and Unicode text.
- Exercise limits 1 and 5, default limit, and invalid limits 0, -1, 6, and
  non-numeric input; verify status codes and useful validation messages.
- Verify unknown order IDs return 404.
- Run normal, slow, and failing provider cases through both API and order
  page. Record status, elapsed time, body, and screenshots.
- Check that fallback results exclude purchased best-sellers and use the
  required reason.

### Contract tester 2 — Privacy, observability, and alerting

- Inspect the provider request log after representative orders; confirm no
  customer names or emails are transmitted.
- Inspect application logs and Grafana traces for customer PII.
- Verify a lookup produces one connected trace across orders,
  recommendations, and the model call; confirm model and token attributes.
- Re-run `bash qa-tools/replay-alerts.sh` after alert-rule changes. Confirm
  the sustained incident pages within 15 minutes and that short spikes,
  deploys, and nightly batch activity do not page.
- Save replay output, trace IDs/screenshots, and any privacy findings with
  timestamps and test conditions.

## QA lead responsibilities and daily hand-off

At the end of the Poland-hours test window, both testers post a concise
handoff containing:

1. Tests run, build/commit under test, environment, AI mode, and pass/fail
   totals.
2. New or retested defects with severity, reproduction steps, expected and
   actual behavior, and links to evidence.
3. Any blocked tests, environment issues, unresolved questions, and the next
   recommended action.

During the US Eastern workday, the QA lead reviews evidence, deduplicates and
prioritizes defects, routes issues to development/on-call owners, confirms
fix scope, and selects targeted retests. The lead posts decisions and
regression risks before the next Poland-hours shift. Critical privacy,
slow-fallback, or paging defects remain release blockers until fixed and
verified.

## Morning checks

At the start of each US Eastern workday, the QA lead should:

- Read the latest Poland-hours handoff and identify blockers or new critical
  findings.
- Confirm the tested build, service health, and AI provider mode (`normal`)
  before starting regression.
- Review overnight CI/Playwright results and ensure report, screenshots, and
  traces are accessible.
- Check that privacy, API contract, fallback latency, and alerting defects
  have owners and current status; escalate unowned critical items.
- Review any new Grafana errors/traces and alert replay output for regressions
  or sensitive data.
- Agree the day's retest scope with the testers and record a go/no-go status
  update. Do not recommend release while any critical acceptance criterion
  remains unverified or failing.
