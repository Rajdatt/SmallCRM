"""Thin Anthropic Messages API wrapper (httpx, no SDK) + tool-use loop."""
import os

import httpx
from fastapi import HTTPException

API_URL = "https://api.anthropic.com/v1/messages"
MAX_TOOL_ROUNDS = 5
TIMEOUT_SECONDS = 30


def ai_configured() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY", "").strip())


def require_ai():
    if not ai_configured():
        raise HTTPException(503, "AI not configured")


def call_anthropic(system: str, messages: list, tools: list) -> dict:
    """One Messages API call. Kept tiny and separate so tests can mock it."""
    payload = {
        "model": os.environ.get("AI_MODEL", "claude-haiku-4-5"),
        "max_tokens": 1024,
        "system": system,
        "messages": messages,
    }
    if tools:
        payload["tools"] = tools
    try:
        resp = httpx.post(
            API_URL,
            headers={
                "x-api-key": os.environ["ANTHROPIC_API_KEY"],
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json=payload,
            timeout=TIMEOUT_SECONDS,
        )
        resp.raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(502, "AI service is unavailable right now. Please try again.")
    return resp.json()


def run_agent(system: str, user_prompt: str, tool_schemas: list, dispatch) -> tuple[str, int, int]:
    """Run the tool-use loop. Returns (final_text, input_tokens, output_tokens).

    dispatch(name, tool_input) -> JSON-serialisable result, already scoped
    to the caller's workspace by the caller.
    """
    messages = [{"role": "user", "content": user_prompt}]
    total_in = total_out = 0
    for _ in range(MAX_TOOL_ROUNDS + 1):
        data = call_anthropic(system, messages, tool_schemas)
        usage = data.get("usage") or {}
        total_in += usage.get("input_tokens", 0)
        total_out += usage.get("output_tokens", 0)
        blocks = data.get("content") or []
        tool_uses = [b for b in blocks if b.get("type") == "tool_use"]
        if data.get("stop_reason") != "tool_use" or not tool_uses:
            text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text").strip()
            return text, total_in, total_out
        messages.append({"role": "assistant", "content": blocks})
        results = []
        for tu in tool_uses:
            import json
            try:
                result = dispatch(tu["name"], tu.get("input") or {})
                results.append({"type": "tool_result", "tool_use_id": tu["id"],
                                "content": json.dumps(result, default=str)})
            except HTTPException as exc:
                results.append({"type": "tool_result", "tool_use_id": tu["id"],
                                "content": str(exc.detail), "is_error": True})
        messages.append({"role": "user", "content": results})
    raise HTTPException(502, "AI took too many steps. Please try again.")
