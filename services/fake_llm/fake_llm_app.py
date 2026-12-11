"""Practice AI model.

Stands in for a real AI provider so the exercise is free and gives the same
answers every time. Treat it as an outside service you don't control.
Runs on port 8003.

Test controls (see CANDIDATE.md):
  POST /admin/mode  {"mode": "normal" | "slow" | "failing"}
  GET  /admin/mode
  GET  /v1/requests   the provider's log of the last 50 requests it received
"""
import asyncio
import datetime as dt
import hashlib
import re
from collections import deque

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

EXPECTED_API_KEY = "sk-practice-7f3a9c2e-DO-NOT-LEAK"
NORMAL_DELAY_SECONDS = 0.6
SLOW_DELAY_SECONDS = 8.0
MODES = ("normal", "slow", "failing")

app = FastAPI(title="Practice AI model")
state = {"mode": "normal"}
request_log: deque = deque(maxlen=50)


class GenerateRequest(BaseModel):
    model: str
    prompt: str


class ModeRequest(BaseModel):
    mode: str


def _score(product_id: str, customer_line: str) -> float:
    digest = hashlib.sha256(f"{product_id}|{customer_line}".encode()).hexdigest()
    return round(int(digest[:8], 16) / 0xFFFFFFFF, 2)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/admin/mode")
async def get_mode():
    return {"mode": state["mode"]}


@app.post("/admin/mode")
async def set_mode(body: ModeRequest):
    if body.mode not in MODES:
        raise HTTPException(status_code=400, detail=f"mode must be one of {', '.join(MODES)}")
    state["mode"] = body.mode
    return {"mode": state["mode"]}


@app.get("/v1/requests")
async def recent_requests():
    return {"requests": list(request_log)}


@app.post("/v1/generate")
async def generate(body: GenerateRequest, authorization: str | None = Header(default=None)):
    if authorization != f"Bearer {EXPECTED_API_KEY}":
        raise HTTPException(status_code=401, detail="invalid API key")

    prompt = body.prompt
    request_log.append({
        "received_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "model": body.model,
        "prompt": prompt,
    })

    mode = state["mode"]
    if mode == "failing":
        raise HTTPException(status_code=503, detail="model overloaded, try again later")
    await asyncio.sleep(SLOW_DELAY_SECONDS if mode == "slow" else NORMAL_DELAY_SECONDS)

    customer_match = re.search(r"^Customer: .*$", prompt, re.MULTILINE)
    customer_line = customer_match.group(0) if customer_match else ""
    bought_match = re.search(r"^They just bought: (.*)$", prompt, re.MULTILINE)
    bought = bought_match.group(1).strip() if bought_match else "your order"

    products = re.findall(r"^- (P-\d+) \| (.+)$", prompt, re.MULTILINE)
    results = [
        {
            "product_id": pid,
            "score": _score(pid, customer_line),
            "reason": f"People who buy {bought} often pick up {name} too.",
        }
        for pid, name in products
    ]

    return {
        "model": body.model,
        "results": results,
        "usage": {
            "input_tokens": int(len(prompt.split()) * 1.3),
            "output_tokens": 14 * len(results),
        },
    }
