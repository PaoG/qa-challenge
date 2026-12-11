"""Replays an alert rule against last week's data for the orders service.

Understands a practical subset of PromQL: plain comparisons, the *_over_time
functions, and joining conditions with "and". Evaluates once per minute, the
way Prometheus would, and applies the rule's "for:" duration.
"""
import csv
import datetime as dt
import math
import re
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "alert-exercise" / "orders_week.csv"


METRICS = (
    "orders_error_rate_percent",
    "orders_p95_latency_ms",
    "orders_requests_per_minute",
)


class RuleError(Exception):
    """The rule couldn't be tested automatically."""


def load_data():
    with open(DATA_FILE, newline="") as f:
        rows = list(csv.DictReader(f))
    times = [dt.datetime.strptime(r["timestamp_utc"], "%Y-%m-%dT%H:%M:%SZ") for r in rows]
    series = {m: [float(r[m]) for r in rows] for m in METRICS}
    return times, series



def parse_duration(text):
    """'10m' -> 600 seconds. Accepts combinations like '1h30m'."""
    text = str(text or "0").strip().strip('"').strip("'")
    if text in ("", "0"):
        return 0
    parts = re.findall(r"(\d+)(ms|s|m|h|d)", text)
    if not parts or "".join(n + u for n, u in parts) != text:
        raise RuleError(f"couldn't read the duration '{text}'")
    mult = {"ms": 0.001, "s": 1, "m": 60, "h": 3600, "d": 86400}
    return sum(int(n) * mult[u] for n, u in parts)


SELECTOR = r"(?P<metric>[a-zA-Z_:][a-zA-Z0-9_:]*)\s*(\{[^}]*\})?"
FUNC_RE = re.compile(
    r"^(?P<func>avg|min|max|sum|count)_over_time\(\s*" + SELECTOR + r"\s*\[(?P<win>[^\]]+)\]\s*\)$"
)
QUANTILE_RE = re.compile(
    r"^quantile_over_time\(\s*(?P<q>[0-9.]+)\s*,\s*" + SELECTOR + r"\s*\[(?P<win>[^\]]+)\]\s*\)$"
)
PLAIN_RE = re.compile(r"^" + SELECTOR + r"$")
COMPARE_RE = re.compile(r"^(?P<lhs>.+?)\s*(?P<op>>=|<=|==|!=|>|<)\s*(?P<num>-?\d+(?:\.\d+)?)$")

OPS = {
    ">": lambda a, b: a > b,
    ">=": lambda a, b: a >= b,
    "<": lambda a, b: a < b,
    "<=": lambda a, b: a <= b,
    "==": lambda a, b: a == b,
    "!=": lambda a, b: a != b,
}


def _strip_parens(s):
    s = s.strip()
    while s.startswith("(") and s.endswith(")"):
        depth = 0
        for i, ch in enumerate(s):
            depth += ch == "("
            depth -= ch == ")"
            if depth == 0 and i < len(s) - 1:
                return s
        s = s[1:-1].strip()
    return s


def _check_metric(name):
    if name not in METRICS:
        raise RuleError(f"'{name}' isn't one of the metrics in this exercise ({', '.join(METRICS)})")


def _window_minutes(text):
    secs = parse_duration(text)
    return max(1, math.ceil(secs / 60))


def _series_for(lhs, series):
    lhs = _strip_parens(lhs)
    m = FUNC_RE.match(lhs)
    if m:
        _check_metric(m["metric"])
        vals, n, func = series[m["metric"]], _window_minutes(m["win"]), m["func"]
        out = []
        for i in range(len(vals)):
            w = vals[max(0, i - n + 1): i + 1]
            out.append({"avg": sum(w) / len(w), "min": min(w), "max": max(w),
                        "sum": sum(w), "count": len(w)}[func])
        return out
    m = QUANTILE_RE.match(lhs)
    if m:
        _check_metric(m["metric"])
        q = float(m["q"])
        vals, n = series[m["metric"]], _window_minutes(m["win"])
        out = []
        for i in range(len(vals)):
            w = sorted(vals[max(0, i - n + 1): i + 1])
            pos = q * (len(w) - 1)
            lo, hi = math.floor(pos), math.ceil(pos)
            out.append(w[lo] + (w[hi] - w[lo]) * (pos - lo))
        return out
    m = PLAIN_RE.match(lhs)
    if m:
        _check_metric(m["metric"])
        return series[m["metric"]]
    raise RuleError(f"the checker can't read '{lhs}'")


def evaluate_expr(expr, series):
    """Returns a list of True/False, one per minute."""
    expr = " ".join(str(expr).split())
    if re.search(r"\bor\b|\bunless\b", expr):
        raise RuleError("'or' and 'unless' aren't supported by the checker")
    parts = re.split(r"\s+and\s+", _strip_parens(expr))
    result = None
    for part in parts:
        m = COMPARE_RE.match(_strip_parens(part))
        if not m:
            raise RuleError(f"the checker needs a comparison with a number, like '> 5', in '{part}'")
        vals = _series_for(m["lhs"], series)
        op, num = OPS[m["op"]], float(m["num"])
        cond = [op(v, num) for v in vals]
        result = cond if result is None else [a and b for a, b in zip(result, cond)]
    return result


def firing_episodes(cond, times, for_seconds):
    """Applies the 'for:' duration and returns (start, end) of each time the alert fired."""
    need = math.ceil(for_seconds / 60)
    episodes, pending_since, firing_start = [], None, None
    for i, ok in enumerate(cond):
        if ok:
            if pending_since is None:
                pending_since = i
            if firing_start is None and i - pending_since >= need:
                firing_start = i
        else:
            if firing_start is not None:
                episodes.append((times[firing_start], times[i - 1]))
            pending_since, firing_start = None, None
    if firing_start is not None:
        episodes.append((times[firing_start], times[-1]))
    return episodes


def replay(rule, times, series):
    """Returns the (start, end) of each time the rule would have paged."""
    expr = rule.get("expr")
    if not expr:
        raise RuleError("the rule has no 'expr'")
    cond = evaluate_expr(expr, series)
    return firing_episodes(cond, times, parse_duration(rule.get("for", "0m")))
