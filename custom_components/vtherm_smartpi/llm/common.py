"""Shared helpers of the SmartPI tools for Home Assistant's LLM API."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from homeassistant.helpers import llm

from ..const import DOMAIN

READ_ONLY_ANNOTATIONS = llm.ToolAnnotations(
    read_only=True,
    destructive=False,
    idempotent=True,
    open_world=False,
)

# Tool names carry the integration domain as prefix, as Home Assistant requires.
TOOL_PREFIX = f"{DOMAIN}__"


def error_result(code: str, **details: Any) -> llm.ToolResult:
    """Return a standard error result: a short code and optional details."""
    return llm.ToolResult(data={"error": code, **details}, error=True)


def number(value: Any) -> float | None:
    """Return the value as a float when it is a real number (a bool is not one), else None."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def get_path(tree: Any, *keys: str) -> Any:
    """Return the nested value at ``keys`` of a mapping tree, None when a level is missing."""
    node = tree
    for key in keys:
        if not isinstance(node, Mapping):
            return None
        node = node.get(key)
    return node
