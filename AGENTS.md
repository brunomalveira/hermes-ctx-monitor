# ctx-monitor

Hermes Agent desktop plugin: a status bar chip with live session context usage
and memory-store fill.

## Scope

This repo is the plugin only — no install artifacts, no app code. Three surfaces:

- `plugin.yaml` — native plugin manifest (no tools/hooks; requires_hermes floor).
- `dashboard/` — the backend API half: `manifest.json` (declares `api:
  plugin_api.py`, hidden tab) and `plugin_api.py` (FastAPI `APIRouter`, mounted
  at `/api/plugins/ctx-monitor/`). Read-only: counts chars in the profile's
  `memories/MEMORY.md` / `USER.md` against the configured limits.
- `desktop/plugin.js` — the desktop chip (`statusBar.right`): context % from the
  live focused-session usage stream (`host.state.focusedUsage`), memory % from
  the backend, polled every 15 s.

## Conventions

- Public plugin surfaces only: the desktop file uses the plugin SDK
  (`@hermes/plugin-sdk` + `react/jsx-runtime`, `jsx()` calls — loaded
  uncompiled, no JSX syntax, no build step); the backend is a plain
  `APIRouter` whose handlers never raise (fold failures into `{ok: false}`).
- Chars, not bytes, for memory fill (UTF-8 files; the memory tool's limit
  counts characters).
- Theme variables for all colors — never hardcoded.
- `version` in `plugin.yaml` bumps with the code it describes; `requires_hermes`
  is a SemVer floor tested against the version the chip was built on.
- Docs in English (the README renders on the Hermes marketplace page).

## Install / test locally

```bash
hermes plugins validate /path/to/this/repo --json   # catalog CI gate
```

Enable per profile with `plugins.enabled` in that profile's config; the chip
appears after a desktop app restart (Settings → Plugins toggles it).
