# AppCreative QA exercise

Thanks for doing this. It's a work sample, not a quiz. A developer says a
feature is ready to release tomorrow. Your job is to find out whether it is.
You'll plan your testing, automate it with Playwright, run it, and write the
QA report you'd send the team.

You'll work on your own, in one sitting, while recording your screen, your
camera and your voice. Use whatever AI tools you normally use. We care more
about how you check the AI's work than how fast you go. If you don't finish
everything, submit what you have.

| Role | Time |
| --- | --- |
| QA engineer | 60 minutes (Parts 1–3) |
| QA lead | 90 minutes (Parts 1–3, then Part 4) |

Plan for about 20 minutes of setup before that. The clock starts only after
setup. If your submission is shortlisted, we'll book a 20-minute call to talk
through your choices.

## Setup (about 20 minutes, before the clock starts)

1. **GitHub account.** Sign in to github.com, or create a free account.
2. **Your own private copy.** On the exercise repository, click **Use this
   template** → **Create a new repository**. Choose **Private**, then
   **Create repository**. Do all your work in this copy.
3. **Give us access.** In your new repository, go to **Settings** →
   **Collaborators** → **Add people**, and add **AppCreative-dev**.
4. **AI tool.** Any AI tool a client could approve is fine (Cursor, GitHub
   Copilot, and so on). If you use Copilot, turn it on at
   github.com/settings/copilot first. Don't paste this code into a public
   chatbot that keeps what you send it.
5. **Open a codespace.** In your repository, click **Code** → **Codespaces**
   → **Create codespace on main**. The first build takes about 10 minutes.
   If asked whether you trust the authors, choose **Trust Folder & Continue**.
6. **Check it works.** In the terminal, run `bash start.sh` and wait for
   four ✅ lines. Then open the PORTS tab and click the globe next to
   **Orders app** to see the shop's order page.
7. **Playwright.** A starter Playwright project in TypeScript is ready in
   `qa-tests/` (run `cd qa-tests && npx playwright test`). You're welcome to
   use Playwright with Python, C# or Java instead. If you do, set it up now,
   before the clock starts, in a folder inside `qa-tests/`.
8. **Recording.** Set up a recorder that captures your screen, your camera
   and your voice, such as Loom with the camera bubble on. You'll share a
   viewable link at the end.

## The rules

- One sitting, recorded from start to finish, camera on.
- Talk through what you're doing and why, especially when you check, fix or
  reject something the AI wrote.
- Work on your own. AI tools are expected; other people are not.
- **Don't change the app's code** in `services/` or the alert rules. You're
  testing them, not fixing them.

## Doing the exercise

1. **Start your recording**, then run `bash begin.sh`. It asks which role
   you're applying for and starts the clock.
2. Do the parts below for your role.
3. Answer the questions in **ANSWERS.md**.
4. Export your AI chat history into the **submission** folder. If your tool
   can't export, copy the conversation into `submission/ai-chat.md`.
5. Stop your recording and copy its link.
6. Run `bash submit.sh` and follow its prompts. It saves everything and
   uploads it to your repository.

## The system

A small online outdoor-gear shop:

- **orders** (port 8001): the order page (open `/` in the browser) and the
  order API.
- **recommendations** (port 8002): asks an AI model which products a
  customer is likely to want next. Only the orders service calls it.
- **practice AI model** (port 8003): stands in for an outside AI provider.
- **Grafana** (port 3000): traces from the app. Open it from the PORTS tab,
  then **Explore** → **Tempo** → **Search**.

**The feature you're testing is described in [STORY.md](STORY.md)**,
including the acceptance criteria and the test data.

### Test controls

These help you test things that are hard to make happen on purpose:

| Command | What it does |
| --- | --- |
| `bash qa-tools/ai-mode.sh slow` | The AI model takes 8 seconds to answer |
| `bash qa-tools/ai-mode.sh failing` | The AI model returns an error every time |
| `bash qa-tools/ai-mode.sh normal` | Back to normal (about half a second) |
| `bash qa-tools/ai-requests.sh` | What the AI provider received: its log of the last 50 requests |
| `bash qa-tools/replay-alerts.sh` | When each alert rule would have paged last week |

Your tests can switch modes too: `POST http://localhost:8003/admin/mode`
with `{"mode": "slow"}`. Set it back to `normal` when you're done.

## Part 1: Plan (about 10 minutes)

Read STORY.md and write your test plan in **TEST-PLAN.md**: the scenarios
you'll cover, grouped by area, and what you're leaving out and why. You
won't have time for everything, so choose.

## Part 2: Automate and run (about 35 minutes)

Write Playwright tests for the most important scenarios and run them. Save
the results in the `submission` folder (the starter project already does
this; with another language, save a report or the console output there).

- Include at least one **API test** and at least one test with the AI model
  in **slow** or **failing** mode.
- Some criteria are easier to check by hand: the traces in Grafana, the
  alert rules (use `qa-tools/replay-alerts.sh` with the data in
  `alert-exercise/`), and what the AI provider receives. Checking those by
  hand is fine. Keep evidence: a trace id, a screenshot or the command
  output.
- A test that fails because the feature is wrong is a good test. Don't
  change it to make it pass.

## Part 3: Report (about 15 minutes)

Fill in **QA-REPORT.md**: your go / no-go call, each defect you found with
steps to reproduce, expected and actual results, severity and evidence,
what you covered, and what you didn't test.

## Part 4: QA leads only (30 minutes)

1. **Release note** (`lead/RELEASE-NOTE.md`): one page for the client's VP
   of Engineering. Your go / no-go call and the top three risks, in plain
   English.
2. **Spoken briefing, about 3 minutes, on your recording.** Present your
   release note as if to the client's leadership on a call. Camera on.
3. **Hand-off plan** (`lead/HANDOFF.md`): you have two contract testers in
   India who work Poland hours, and you work US Eastern hours. How would
   you split the testing that's left, and what would you check each morning?

## Checking your own work

Run `bash check.sh` at any time. It checks that the app is running and that
your files are in place. It doesn't grade anything.
