# Test plan

## Scope and test approach

I will test the order page and recommendation API against every order in the
test-data table, normally and with the AI provider in slow/failing mode. API
checks will be automated in Playwright. UI behavior, provider privacy,
Grafana traces, and alert replay will be checked by hand with saved evidence.

The primary success target is that the feature returns useful, valid
recommendations within 2 seconds without exposing customer data or an AI
provider failure. The test run will finish by resetting the AI provider to
`normal`.

## Test data

| Order | Customer | Items already in the order |
| --- | --- | --- |
| A1001 | Jordan Lee | Trail Running Shoes, Wool Hiking Socks |
| A1002 | Sam Rivera | Insulated Water Bottle |
| A1003 | Alex Chen | Snowboard, Snowboard Bindings |
| A1004 | Priya Nair | Rain Shell Jacket |
| A1005 | Mateo Silva | Trekking Poles, Headlamp, Daypack 20L, Merino Base Layer |
| A1006 | Jordan Lee | Ski Goggles |

Catalog best-sellers, in rank order: Wool Hiking Socks, Insulated Water
Bottle, Headlamp, Rain Shell Jacket, Camp Stove.

## Scenarios

| ID | Area | Scenario and method | Priority | Expected result / evidence |
| --- | --- | --- | --- | --- |
| R1 | Recommendations | Positive: open A1001 through A1006 and verify that the order items and exactly 3 recommendations are shown. Automated UI, plus spot check by hand. | P1 | Each page shows the correct order items and three distinct recommendation cards. Save screenshots for normal and fallback responses. |
| R2 | Recommendations | Positive: call the API for all six orders with no `limit`. Automated API. | P1 | Response status is 200; `order_id` matches the requested ID; `recommendations` contains exactly 3 entries. |
| R3 | Recommendations | Positive: validate every recommendation shape for all six orders. Automated API. | P1 | Every entry has product ID, product name, short reason, and numeric `score` in the inclusive range 0 to 1. |
| R4 | Recommendations | Positive: verify descending score order for all six orders. Automated API and by hand spot check. | P1 | Scores are sorted from highest to lowest with no out-of-order entry. |
| R5 | Recommendations | Negative: verify that no recommendation duplicates an item in the requested order. Automated API for all six orders. | P1 | No recommended product ID or name is in that order's item set. |
| R6 | Recommendations | Positive/negative: verify fallback recommendations in `slow` and `failing` modes for all six orders. Automated API and UI. | P1 | Still under 2 seconds, never an HTTP/UI error, and three best-sellers not already bought; every reason is exactly `Popular with other customers`. |
| R7 | Recommendations | Negative: verify that provider delay and provider failure do not break the UI. Automated UI in `slow` and `failing` modes. | P1 | Page remains usable and shows the fallback instead of a provider error, spinner, blank section, or stale order data. |
| R8 | Recommendations | Positive: verify Unicode names and reasons for catalog products where names include accents or non-English characters. Automated API and by hand in the UI. | P1 | Text is returned and displayed as the original characters without corruption, replacement characters, or encoding problems. |
| R9 | Recommendations | Positive: confirm the API response root object and field types. Automated API for A1001 and negative/provider modes. | P1 | JSON exactly contains the response purpose: string `order_id` and an array named `recommendations`, with no unexpected customer fields. |
| S1 | Speed | Positive: measure normal API and page latency for all six orders. Automated Playwright. | P1 | API and page complete in under 2 seconds (record elapsed time for every order). |
| S2 | Speed | Negative: switch to `slow`, where the provider takes about 8 seconds, then measure API and page latency for A1001 and A1005. Automated. | P1 | Page/API fall back within 2 seconds and do not wait for the provider timeout. |
| S3 | Speed | Negative: switch to `failing`, measure API and page latency, and repeat for at least A1002 and A1006. Automated. | P1 | Page/API return fallback within 2 seconds with no 4xx/5xx from the application or visible provider error. |
| P1 | Partner API | Positive: omit `limit` for A1001. Automated API. | P1 | Status 200 and exactly 3 recommendations. |
| P2 | Partner API | Boundary positive: request `limit=1`, `limit=3`, and `limit=5` for A1001. Automated API. | P1 | Status 200 and array length equals the requested limit. |
| P3 | Partner API | Boundary negative: request `limit=0` and `limit=-1`. Automated API. | P1 | Status 400 with a clear message that limit must be between 1 and 5. |
| P4 | Partner API | Boundary negative: request `limit=6` and a larger value. Automated API. | P1 | Status 400 with a clear message that limit must be between 1 and 5. |
| P5 | Partner API | Negative: request a non-numeric or empty string as `limit`. Automated API. | P2 | Status 400, not 500 or 200, with a clear validation message. |
| P6 | Partner API | Negative: request an unknown order ID such as `ZZ9999`. Automated API and by hand. | P1 | Status 404; no recommendation array or customer details are returned. |
| P7 | Partner API | Negative: request a malformed or empty order ID through the route. Automated API if reachable. | P2 | 404 or 400 according to route behavior; no server error or sensitive data. |
| P8 | Partner API | Positive/negative: repeat representative requests in slow/failing mode. Automated API. | P1 | Limit and unknown-order behavior remain correct; fallback count honors valid limits. |
| PV1 | Privacy | Negative: call A1001 or A1006 and inspect the provider log through `qa-tools/ai-requests.sh`. Manual. | P1 | Provider request contains no customer name or email. Save redacted relevant log lines. |
| PV2 | Privacy | Negative: inspect Grafana traces and application logs after an order lookup. Manual. | P1 | No customer name or email appears in trace attributes, spans, or logs. Save evidence. |
| PV3 | Privacy | Negative: generate an AI failure and verify privacy/evidence in provider and application logs. Manual. | P2 | Failure details do not expose customer name or email. |
| O1 | Observability | Positive: look up A1001 once in normal mode and locate exactly one trace in Grafana. Manual. | P1 | Tempo shows one connected trace spanning orders, recommendations, and the practice AI call. Save trace ID. |
| O2 | Observability | Negative: verify that a single lookup does not create disconnected or duplicate traces. Manual. | P2 | Spans are one connected trace, with no duplicate top-level order lookup trace. |
| O3 | Observability | Positive: inspect the AI model span. Manual. | P1 | Span is identifiable as the AI model call and includes model name and token usage. Save screenshot/trace details. |
| O4 | Observability | Positive/negative: inspect traces for normal, slow, and failing calls. Manual. | P2 | Slow/failing outcomes are represented by spans/status without leaking provider errors or customer PII. |
| A1 | Alerting | Negative/positive: replay the alert rules against `alert-exercise/orders_week.csv`. Manual. | P1 | Record exact replayed pages, page count, start/end times, and whether sustained incidents match INC-2291. |
| A2 | Alerting | Positive: verify the 10-minute sustained >10% error rule detects the INC-2291-style interval. Manual replay. | P1 | It begins paging within 15 minutes of the sustained rise. |
| A3 | Alerting | Negative: verify short 1-4 minute error spikes do not page. Manual replay/spot check. | P1 | `OrdersErrorSpike` must not be considered acceptable noise; it should not page without sustained criteria. |
| A4 | Alerting | Negative: verify deploy-related raised errors do not page. Manual replay/spot check. | P1 | Known ~7-minute deploy spikes do not produce a page. |
| A5 | Alerting | Negative: verify the 02:00-02:26 nightly batch latency period does not page. Manual replay/spot check. | P1 | No page is emitted because there are no batch-job failures. |

## Test execution order

1. Start in `normal` mode and run happy-path API/UI, limit, shape, ordering,
   excluded-item, Unicode, latency, and privacy checks.
2. Switch to `slow` and run representative API/UI and latency checks, then
   switch to `failing` and repeat. Reset to `normal` after testing.
3. Run provider-log, Grafana, and trace checks after normal and failure
   lookups so evidence remains isolated and identifiable.
4. Replay alert rules last and capture the complete command output.

## Exit criteria

- P1 scenarios are run and reported.
- All six order records are checked for excluded purchased items.
- Normal, slow, and failing behavior have API and UI evidence.
- Provider privacy, trace privacy, traces, and alert replay are documented.
- The AI provider is returned to `normal`.

## Defects and evidence

For every defect, preserve HTTP status and body, request URL, elapsed time,
AI mode, order ID, Playwright test name/output, screenshot or trace ID,
provider-log excerpt, and alert replay output where relevant.

## Not covered, and why

- Full cross-browser/device coverage is out of scope for this 60/90-minute
  exercise; use Chromium and Playwright's responsive/page assertions instead.
- Load, soak, concurrency, and multi-provider fault injection are not covered;
  they require a scale environment and more time than this release check.
- Security penetration testing and formal PII classification are out of scope;
  this plan verifies only the named customer-name/email privacy requirements.
- Real-world outside AI-provider behavior is represented by the practice
  provider's normal, slow, and failing modes.
- Time/order data that are not described in `INC-2291.md` or
  `orders_week.csv` are not assumed or extrapolated.
