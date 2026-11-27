"""ctx-monitor — backend API: memory store fill for the desktop status bar chip.

Mounted at ``/api/plugins/ctx-monitor/`` by the dashboard plugin system.
Read-only: counts chars in the profile's ``memories/MEMORY.md`` / ``USER.md``
against the configured ``memory.memory_char_limit`` / ``memory.user_char_limit``.
Chars, not bytes — the memory tool's limit counts characters and the files are
UTF-8 (accented text would skew a byte count). A plugin handler must never
raise out to the client: every failure folds into the "no data" contract.
"""

from fastapi import APIRouter

router = APIRouter()

_MEMORY_DEFAULT_LIMIT = 2200  # ~800 tokens
_USER_DEFAULT_LIMIT = 1375  # ~500 tokens


def _configured_limit(config, key: str, default: int) -> int:
    """``memory.<key>`` from the profile config, else the built-in default."""
    try:
        mem = config.get("memory")
        value = int(mem.get(key, default)) if isinstance(mem, dict) else default
    except (TypeError, ValueError):
        return default
    return value if value > 0 else default


def _store_stats(home, filename: str, limit: int) -> dict:
    """Chars used by one memory store file vs its limit."""
    from pathlib import Path

    path = Path(home) / "memories" / filename
    try:
        used = len(path.read_text(encoding="utf-8"))
    except OSError:
        used = None
    pct = round(used * 100 / limit, 1) if used is not None and limit > 0 else None
    return {"file": filename, "used_chars": used, "limit_chars": limit, "pct": pct}


@router.get("/stats")
async def stats():
    """Fill of both memory stores: used chars, limit and percent."""
    try:
        from hermes_constants import get_hermes_home

        home = get_hermes_home()
    except Exception as exc:  # plugin contract: never raise out of the handler
        return {"ok": False, "error": type(exc).__name__}
    try:
        from hermes_cli.config import load_config_readonly

        config = load_config_readonly()
    except Exception:
        config = {}
    return {
        "ok": True,
        "memory": _store_stats(
            home, "MEMORY.md", _configured_limit(config, "memory_char_limit", _MEMORY_DEFAULT_LIMIT)
        ),
        "user": _store_stats(
            home, "USER.md", _configured_limit(config, "user_char_limit", _USER_DEFAULT_LIMIT)
        ),
    }
