"""Health check for the AppCreative QA exercise.

Run it with:  bash check.sh

It confirms that the app is running and your files are in place.
It does not grade anything.
"""
import datetime as dt
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
REPORT_FILE = ROOT / "check-results.txt"
PLACEHOLDER = "_Write your"
TEST_SUFFIXES = (".ts", ".js", ".py", ".cs", ".java")

SERVICES = {
    "orders": "http://localhost:8001/health",
    "recommendations": "http://localhost:8002/health",
    "practice AI model": "http://localhost:8003/health",
    "Grafana": "http://localhost:3000/api/health",
}

OK, BAD, WARN = "✅", "❌", "⚠️ "
lines = []


def say(text=""):
    print(text, flush=True)
    lines.append(text)


def heading(text):
    say()
    say(text)
    say("-" * len(text))


def filled(path):
    p = ROOT / path
    return p.is_file() and PLACEHOLDER not in p.read_text(encoding="utf-8", errors="ignore")


def main():
    say("=" * 60)
    say(f" AppCreative QA exercise health check   {dt.datetime.now():%Y-%m-%d %H:%M}")
    say("=" * 60)
    say(" Confirms the app is running and your files are in place.")
    say(" It doesn't grade anything.")

    heading("The app")
    for name, url in SERVICES.items():
        try:
            httpx.get(url, timeout=3).raise_for_status()
            say(f"{OK} {name} is running")
        except Exception:
            say(f"{BAD} {name} isn't running (run 'bash start.sh')")
    try:
        mode = httpx.get("http://localhost:8003/admin/mode", timeout=3).json().get("mode")
        if mode != "normal":
            say(f"{WARN} The AI model is still in '{mode}' mode. Run 'bash qa-tools/ai-mode.sh normal'.")
    except Exception:
        pass

    heading("Your work")
    role = (ROOT / "submission" / "role.txt")
    role = role.read_text().strip() if role.is_file() else None
    say(f"   Role: {role}" if role else f"{WARN} The clock hasn't started ('bash begin.sh')")

    tests = [p for p in (ROOT / "qa-tests").rglob("*")
             if p.is_file() and p.suffix in TEST_SUFFIXES
             and "node_modules" not in p.parts and p.name != "playwright.config.ts"
             and p.name != "example.spec.ts"]
    say(f"{OK} Found {len(tests)} test file(s) of your own in qa-tests/" if tests
        else f"{BAD} No test files of your own in qa-tests/ yet")

    results = [p for p in (ROOT / "submission").glob("*") if p.name.startswith("test-")]
    say(f"{OK} Test results saved in submission/" if results
        else f"{WARN} No test results in submission/ yet (run your tests)")

    files = ["TEST-PLAN.md", "QA-REPORT.md", "ANSWERS.md"]
    if role == "QA lead":
        files += ["lead/RELEASE-NOTE.md", "lead/HANDOFF.md"]
    for f in files:
        say(f"{OK} {f} is filled in" if filled(f) else f"{BAD} {f} is still empty")

    say()
    REPORT_FILE.write_text("\n".join(lines) + "\n")
    print(f"Saved this report to {REPORT_FILE.name}")


if __name__ == "__main__":
    main()
