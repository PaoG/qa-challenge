"""Shows when each rule in alert-exercise/orders-alerts.yaml would have paged
last week, using the minute-by-minute data in orders_week.csv.

Run it with:  bash qa-tools/replay-alerts.sh  [path to a rules file]
"""
import sys
from pathlib import Path

import yaml

import alert_eval

ROOT = Path(__file__).resolve().parent.parent
rules_file = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "alert-exercise" / "orders-alerts.yaml"

doc = yaml.safe_load(rules_file.read_text()) or {}
rules = [r for g in doc.get("groups", []) for r in (g.get("rules") or [])]
times, series = alert_eval.load_data()
print(f"Replaying {len(rules)} rule(s) from {rules_file.name} against "
      f"{times[0]:%a %d %b} to {times[-1]:%a %d %b %Y} (UTC)\n")

for rule in rules:
    name = rule.get("alert", "unnamed")
    expr = " ".join(str(rule.get("expr", "")).split())
    print(f"{name}:  {expr}   for: {rule.get('for', '0m')}   severity: {rule.get('labels', {}).get('severity', '-')}")
    try:
        episodes = alert_eval.replay(rule, times, series)
    except alert_eval.RuleError as exc:
        print(f"   Couldn't replay this rule: {exc}\n")
        continue
    print(f"   Would have fired {len(episodes)} time(s)")
    for start, end in episodes:
        minutes = int((end - start).total_seconds() // 60) + 1
        print(f"   - {start:%a %d %b %H:%M} to {end:%H:%M} UTC  ({minutes} min)")
    print()
