# AI chat transcript

This file records the visible user prompts and assistant replies from this
QA-exercise conversation. Tool calls and hidden system/developer instructions
are not included.

## 2026-12-11 — Setup and test-plan work

**User:** AI Test - Setup Stage

**Assistant:** I’ll inspect the setup instructions and repository state, then
run the required setup.

**Assistant action summary:** Read `CANDIDATE.md`, checked repository status,
and attempted to start the exercise services. That command was interrupted.

**User:** improve the TEST-PLAN.md file adding all the missing positive and
negative test and make the change on the file

**Assistant:** I’ll derive the full scenario matrix from the story and
acceptance criteria, then replace the plan with positive, negative, and
observability coverage.

**Assistant action summary:** Reworked `TEST-PLAN.md` with positive, negative,
boundary, performance, API, privacy, observability, and alerting scenarios;
included test data, execution order, exit criteria, evidence, and exclusions.
`bash check.sh` confirmed the plan was filled in.

**Assistant:** Updated `TEST-PLAN.md` with:

- Positive, negative, and boundary scenarios
- Coverage for all six test orders
- Slow/failing AI modes and latency checks
- Privacy and observability validation
- Alert replay scenarios
- Execution order and evidence requirements

`bash check.sh` confirms the test plan is filled in.

## Playwright tests and results

**User:** write playwright test using the TEST-PLAN.md and save the results in
the submission folder give the results in a report in html format which
includes the actual and expected behaviour with an screenshot of the output
and trace to check the error

**Assistant:** I’ll inspect the orders and recommendations implementations
plus the starter config, then add focused Playwright coverage and run it to
produce HTML/JUnit evidence.

**Assistant action summary:** Added Playwright coverage for recommendation
counts, shape, score ordering, API limits, unknown orders, order-page content,
slow/failing AI behavior, fallback results, Unicode display, and provider
privacy. Configured screenshots and traces, ran the tests, and generated the
HTML/JUnit report. Result: 4 passed and 6 failed. Reset the AI provider to
`normal`.

**Assistant:** Added Playwright tests in `qa-tests/tests/recommendations.spec.ts`
and updated `qa-tests/playwright.config.ts`.

- Test results: **4 passed, 6 failed**
- HTML report: `submission/test-report/index.html`
- JUnit report: `submission/test-results.xml`
- Screenshots: `submission/screenshots/`
- The HTML report includes expected/actual behavior, screenshots, JSON
  responses, and Playwright traces.
- The AI provider is reset to `normal`.

**User:** open the HTML report in a browser

**Assistant action summary:** Tried opening the report with a local browser
launcher; no launcher was available. Started a local HTTP server for the
report, but its responsiveness/opening in a browser was not confirmed before
the conversation moved on.

## Defect write-up

**User:** with the results and with this summary, We tested the Recomendations
area were we got most of the failures, the tests didn't pass and the
application was mostly giving inacurate recomendations and the score order
and limits didn't give a good reponse
In the alers section we saw that with >10 rate we didn't get any event or
incident we need to fix that part as critical
The API Partners is getting client information which is also critical
In not normal or slow mode the app is showing error which is also critical ,
create defect in this format, For each: ID, title, severity, area, steps to
reproduce, expected result,
actual result, evidence (test name, trace id, screenshot or output)., do it
in text here

**Assistant:** Reported these defects:

1. **DEF-REC-001 — Recommendation count and score order are incorrect**
   (High / release-blocking). All six orders returned 4 recommendations
   instead of 3; scores were ascending, not descending.
2. **DEF-API-001 — Partner API limit is off by one and accepts invalid values**
   (High). Default and valid limits returned one extra recommendation;
   invalid values 0, -1, and 6 returned HTTP 200 instead of 400.
3. **DEF-API-002 — Unknown order ID returns recommendations instead of 404**
   (High). `ZZ9999` returned HTTP 200 with recommendations.
4. **DEF-PRIV-001 — Customer name and email are sent to the AI provider**
   (Critical). Provider prompts included Jordan Lee's name and email.
   Clarified that this proves exposure to the AI provider, not that the
   partner API response itself contains the data.
5. **DEF-AI-001 — Slow AI mode exceeds the response-time limit**
   (Critical). The request took 5,012 ms against a 2-second requirement.
6. **DEF-ALERT-001 — Sustained >10% order errors do not produce an alert**
   (Critical), based on the user's manual replay observation. The Playwright
   run did not capture alert replay output.

The failing-provider scenario passed for the tested case; the measured
AI-mode defect was specifically in slow mode.

## Chat export request

**User:** export AI chat of here in the submission folder
