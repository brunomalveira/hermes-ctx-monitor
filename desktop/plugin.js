/**
 * ctx-monitor — status bar chip: live session context % + memory store %.
 *
 * Desktop half of the unified agent-plugin package at
 * ~/.hermes/plugins/ctx-monitor/ (the Electron shell copies this file into
 * desktop-plugins/ctx-monitor/; toggle it on in Settings → Plugins).
 *
 * Data sources:
 *  - context %: host.state.focusedUsage — live streamed UsageStats of the
 *    focused session (context_percent / context_used / context_max), no RPC.
 *  - memory %: this plugin's Python backend (dashboard/plugin_api.py),
 *    polled slowly via ctx.rest('/stats') → /api/plugins/ctx-monitor/stats.
 *
 * Plain ESM, loaded uncompiled — jsx() calls, not JSX syntax. Theme vars
 * only; no hardcoded colors.
 */

import { cn, haptic, host, Tip, useQuery, useValue } from '@hermes/plugin-sdk'
import { jsx } from 'react/jsx-runtime'

const ID = 'ctx-monitor'
const HIGH_PCT = 85
const MEM_POLL_MS = 15000

let _ctx = null

function pctOf(used, max) {
  return typeof used === 'number' && typeof max === 'number' && max > 0
    ? Math.max(0, Math.min(100, Math.round((used / max) * 100)))
    : null
}

function contextPct(usage) {
  if (!usage) return null
  if (typeof usage.context_percent === 'number' && Number.isFinite(usage.context_percent) && usage.context_max) {
    return Math.max(0, Math.min(100, Math.round(usage.context_percent)))
  }
  return pctOf(usage.context_used, usage.context_max)
}

function fmt(pct) {
  return pct == null ? '—' : `${pct}%`
}

function CtxChip() {
  const usage = useValue(host.state.focusedUsage)
  const { data } = useQuery({
    queryKey: [ID, 'stats'],
    queryFn: () => _ctx.rest('/stats'),
    refetchInterval: MEM_POLL_MS,
    retry: false
  })

  const ctxPct = contextPct(usage)
  const memPct = data && data.ok ? pctOf(data.memory && data.memory.used_chars, data.memory && data.memory.limit_chars) : null
  const high = Math.max(ctxPct || 0, memPct || 0) >= HIGH_PCT

  const memLine = data && data.ok && data.memory && data.memory.used_chars != null
    ? `memory: ${data.memory.used_chars}/${data.memory.limit_chars} chars (${fmt(memPct)})`
    : 'memory: —'
  const ctxLine = usage && usage.context_max
    ? `context: ~${Math.round(usage.context_used || 0)}/${Math.round(usage.context_max)} tokens (${fmt(ctxPct)})`
    : `context: ${fmt(ctxPct)}`

  return jsx(Tip, {
    label: `${ctxLine}\n${memLine}`,
    children: jsx('button', {
      className: cn(
        'inline-flex h-full items-center gap-1 px-1.5 text-[0.6875rem] transition-colors',
        high ? 'text-(--ui-accent)' : 'text-(--ui-text-tertiary)',
        'hover:bg-(--chrome-action-hover) hover:text-foreground'
      ),
      type: 'button',
      onClick: () => {
        haptic('tap')
        host.notify({ kind: 'info', message: `CTX ${fmt(ctxPct)} · MEM ${fmt(memPct)}` })
      },
      children: `CTX ${fmt(ctxPct)} · MEM ${fmt(memPct)}`
    })
  })
}

export default {
  id: ID, // must match the plugins/<id>/ folder name
  name: 'Context & Memory Monitor',
  register(ctx) {
    _ctx = ctx
    ctx.register({
      id: 'chip',
      area: 'statusBar.right',
      order: 130,
      render: () => jsx(CtxChip, {})
    })
  }
}
