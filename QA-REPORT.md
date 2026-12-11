# QA report — You might also like recommendations

## Summary

**Release recommendation: NO-GO.** The Playwright run had 4 passing and 6
failing tests. Recommendation count/ranking, limit validation, unknown-order
handling, slow-provider latency, and provider privacy have release-impacting
defects. Alert replay also shows the paging rules do not meet the sustained
incident and noise requirements.

The failing-provider scenario returned fallback recommendations in the
tested case. The slow-provider scenario did not meet the response-time
requirement. Do not release until the critical privacy, alerting, and slow
fallback issues are fixed and the affected tests pass.

## Defects

### DEF-REC-001 — Recommendation count and score order are incorrect

- **Severity:** High / release-blocking
- **Area:** Recommendations
- **Steps to reproduce:** Request `GET /orders/{orderId}/recommendations`
  without a limit for A1001–A1006.
- **Expected result:** Exactly 3 recommendations per order, ranked from
  highest score to lowest.
- **Actual result:** Each order returned 4 recommendations, with scores in
  ascending order. A1001 returned scores `0.09, 0.24, 0.31, 0.33`.
- **Evidence:** Playwright test `API shape, count, score range, and descending
  order for all test orders`; [HTML report](submission/test-report/index.html),
  [JUnit results](submission/test-results.xml), and
  [A1001 screenshot](submission/screenshots/order-A1001-normal.png).

### DEF-REC-002 — Unicode product reason is blank

- **Severity:** Medium
- **Area:** Recommendations / localization
- **Steps to reproduce:** Request A1001 recommendations with `limit=5` and
  inspect the `Après-Ski Boots` recommendation.
- **Expected result:** The product name and its short reason display with
  their original non-English characters.
- **Actual result:** The product name is preserved, but its reason is an empty
  string. The API response observed during testing had `"reason": ""`.
- **Evidence:** API response from
  `GET /orders/A1001/recommendations?limit=5`; see
  [HTML report](submission/test-report/index.html) and the captured
  [Unicode screenshot](submission/screenshots/order-A1001-unicode.png).

### DEF-API-001 — Partner API limit is off by one and accepts invalid values

- **Severity:** High
- **Area:** Partner API
- **Steps to reproduce:** Request A1001 with no limit, then `limit=1`,
  `limit=3`, `limit=5`, `limit=0`, `limit=-1`, and `limit=6`.
- **Expected result:** Default returns 3; valid limits return exactly the
  requested number; values outside 1–5 return HTTP 400 with a validation
  message.
- **Actual result:** The default returned 4; limits 1, 3, and 5 returned 2,
  4, and 6 respectively. Invalid values 0, -1, and 6 returned HTTP 200.
- **Evidence:** Playwright test `Partner API limit validation and default`;
  [HTML report](submission/test-report/index.html) and
  [JUnit results](submission/test-results.xml).

### DEF-API-002 — Unknown order ID returns recommendations instead of 404

- **Severity:** High
- **Area:** Partner API
- **Steps to reproduce:** Request `GET /orders/ZZ9999/recommendations`.
- **Expected result:** HTTP 404 Not Found.
- **Actual result:** HTTP 200 with a recommendation list for the unknown
  order.
- **Evidence:** Playwright test `Unknown order ID returns 404`;
  [HTML report](submission/test-report/index.html) and
  [JUnit results](submission/test-results.xml).

### DEF-PRIV-001 — Customer name and email are sent to the AI provider

- **Severity:** Critical
- **Area:** Privacy
- **Steps to reproduce:** Look up A1001 or A1006, then inspect the practice AI
  provider request log.
- **Expected result:** AI provider prompts contain no customer personal data.
- **Actual result:** Prompts included Jordan Lee's name and
  `jordan.lee@example.com`. The privacy test found PII in 30 logged prompts.
  This confirms exposure to the AI provider; it does not show that the
  partner API response itself contains this data.
- **Evidence:** Playwright test `Customer PII is not sent to practice AI
  provider`; [HTML report](submission/test-report/index.html) and
  [JUnit results](submission/test-results.xml).

### DEF-AI-001 — Slow AI mode exceeds the response-time limit

- **Severity:** Critical
- **Area:** AI fallback / performance
- **Steps to reproduce:** Set the provider to `slow`, then request A1001
  recommendations.
- **Expected result:** Return best-seller fallback within 2 seconds, without
  showing an AI-provider error.
- **Actual result:** The API took 5,012 ms, over the 2-second limit. The order
  page did not demonstrate a successful, timely fallback in slow mode.
- **Evidence:** Playwright test `Slow AI mode falls back within 2 seconds`;
  [HTML report](submission/test-report/index.html),
  [slow-mode screenshot](submission/screenshots/order-A1001-slow.png), and
  [JUnit results](submission/test-results.xml).

### DEF-ALERT-001 — Paging rules both miss sustained >10% errors and page on noise

- **Severity:** Critical
- **Area:** Alerting
- **Steps to reproduce:** Run `bash qa-tools/replay-alerts.sh` against the
  supplied `alert-exercise/orders_week.csv` data.
- **Expected result:** Page for sustained order errors within 15 minutes,
  while suppressing short spikes, deploy noise, and the nightly batch period.
- **Actual result:** `OrdersSustainedErrors` (`>10% for 10m`) would have fired
  **0 times**. `OrdersErrorSpike` (`>5% for 0m`) would have fired **23 times**,
  including 1–4 minute spikes and 7-minute periods. It did include the
  INC-2291 interval (25 Nov, 09:42–10:08 UTC), but the rule set does not
  distinguish that sustained incident from known noise.
- **Evidence:** Alert replay run against the supplied metrics on 11 Dec 2026;
  command output reported 0 `OrdersSustainedErrors` firings and 23
  `OrdersErrorSpike` firings. No replay output file was saved.

## Coverage

- Playwright tested the order page and recommendations API, including all six
  test orders, recommendation shape/count/score order, purchased-item
  exclusion, limits, unknown order IDs, slow and failing provider behavior,
  fallback behavior, Unicode product names, and provider request privacy.
- Test result: **4 passed, 6 failed**. Passing cases included failing-provider
  fallback, fallback recommendation rules, Unicode product name retrieval,
  and the starter page-load check.
- Alert rules were replayed against the provided week of data. The provider
  request log was inspected by an automated privacy test.
- Playwright traces, screenshots, response evidence, HTML report, and JUnit
  output are in `submission/` and `qa-tests/test-results/`.

## Not tested

- Grafana trace topology, model/token span attributes, and customer PII in
  traces or application logs were not manually verified.
- Cross-browser/device compatibility, load/soak/concurrency, and production
  provider behavior were not tested.
- Recommendation relevance was not independently judged by a product/domain
  reviewer; the automated checks verified contract fields, count, ordering,
  and exclusions.
