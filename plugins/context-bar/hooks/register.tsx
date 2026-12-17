import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { CtxLimit, CtxSegment, CtxSnapshot } from '../types'
import { STAGE_H, stageFrame } from './stage'

const snapshot = atom({ plugin: 'context-bar', key: 'snapshot' } as const, null)
const isHidden = atom({ plugin: 'context-bar', key: 'isHidden' } as const, false)
const limitsAtom = atom({ plugin: 'context-bar', key: 'limits' } as const, [])

const COMMAND = 'show-context'
const THROTTLE_MS = 3000

// The plan-usage figures /usage shows: a read-only account endpoint that runs
// no model, so polling it costs no tokens and no session quota.
const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage'
// The endpoint is rate-limited per account, not per session, so every open
// session shares one schedule through the store: one read per gap in all.
const USAGE_POLL_MS = 5 * 60_000
const USAGE_MIN_GAP_MS = 5 * 60_000
// After a 429, back off (doubling, capped) unless the server says how long.
const USAGE_BACKOFF_MAX_MS = 60 * 60_000
// Last figures seen, kept across sessions so a reopened one starts with them.
const LIMITS_KEY = 'limits'
// When the next account read may happen, and the backoff in force, shared by all sessions.
const USAGE_NEXT_KEY = 'usageNextAt'
const USAGE_BACKOFF_KEY = 'usageBackoffMs'
// The boxes always drawn, in this order, data or not, so the layout never shifts.
const LIMIT_SLOTS = ['5h', '7d']

// Short labels for /context's category names; anything unknown keeps its first word.
// CSS px per band column on the desktop surface, for sizing the walker strip.
// No surface reports its real pixel width, so this errs wide: the strip is
// baked a little wider than the band and the surface fits it to the band,
// cropping the overhang evenly off both ends at full scale (see svgOf).
const DESKTOP_CELL_PX = 9.8
// One show per load: stable across redraws, different each session.
const RAICHU_SEED = Math.floor(Math.random() * 2 ** 31)
// Each drawing of the stage runs out at a known time (a scene ends, or a long
// one moves to its next part); one timer per such time asks for a redraw then.
const wakes = new Set<number>()

const SHORT: Record<string, string> = {
  'System prompt': 'sys',
  'System tools': 'tools',
  'MCP tools': 'mcp',
  'Custom agents': 'agents',
  'Memory files': 'memory',
  Skills: 'skills',
  Messages: 'msgs',
}

const shortLabel = (name: string) =>
  SHORT[name] ?? name.split(' ')[0]!.toLowerCase()

const fmt = (n: number) => {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M`
  if (n >= 100_000) return `${Math.round(n / 1000)}k`
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}k`
  return `${n}`
}

const LIMIT_LABEL: Record<string, string> = { five_hour: '5h', seven_day: '7d', spend_limit: 'spend' }

// One hue per rate-limit window: its label and reset time share it, so each
// group reads at a glance; the percent itself is coloured by severity.
const LIMIT_HUE: Record<string, string> = { '5h': '#56b6c2', '7d': '#c678dd', spend: '#d19a66' }

const C = {
  ok: '#98c379',
  warn: '#e5c07b',
  hot: '#e06c75',
  used: '#61afef',
  compact: '#d19a66',
  free: '#98c379',
}

const severity = (pct: number) => (pct >= 80 ? C.hot : pct >= 50 ? C.warn : C.ok)

const untilReset = (iso: string | undefined, now: number) => {
  if (!iso) return ''
  const at = Date.parse(iso)
  if (Number.isNaN(at) || at <= now) return ''
  const mins = Math.round((at - now) / 60_000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  return d > 0 ? `${d}d${h}h` : h > 0 ? `${h}h${m}m` : `${m}m`
}

// Splits `width` cells across segments by share of `max`; every non-empty
// used segment gets at least one cell so small categories stay visible.
const allocate = (segments: CtxSegment[], max: number, width: number) => {
  const cells = segments.map(s =>
    s.kind === 'free' || s.tokens <= 0 ? 0 : Math.max(1, Math.round((s.tokens / max) * width)),
  )
  let taken = cells.reduce((a, b) => a + b, 0)
  while (taken > width) {
    const i = cells.indexOf(Math.max(...cells))
    cells[i]! -= 1
    taken -= 1
  }
  const free = segments.findIndex(s => s.kind === 'free')
  if (free >= 0) cells[free] = width - taken
  return cells
}

const refresh = async ($: EngineInterface) => {
  const usage = await $.session.usage({ breakdown: 'summary' })
  const b = usage.context.breakdown
  if (!b) return

  const segments: CtxSegment[] = b.categories
    .filter(c => c.kind !== 'deferred')
    .map(c => ({
      label: c.kind === 'used' ? shortLabel(c.name) : c.kind,
      tokens: c.tokens,
      color: c.color,
      kind: c.kind as CtxSegment['kind'],
    }))
  // Keep the compaction buffer at the far right, free space just before it.
  segments.sort((a, z) => (a.kind === z.kind ? 0 : a.kind === 'buffer' ? 1 : z.kind === 'buffer' ? -1 : 0))

  await saveLimits(
    $,
    usage.rateLimits.map(r => ({ label: LIMIT_LABEL[r.kind] ?? r.kind, percent: r.percentUsed, resetsAt: r.resetsAt })),
  )

  const next: CtxSnapshot = {
    used: b.totalTokens,
    max: b.rawMaxTokens,
    percent: b.percentage,
    compactAt: b.isAutoCompactEnabled ? b.autoCompactThreshold : undefined,
    segments,
    takenAt: await $.clock.now(),
  }
  await update($, snapshot, () => next)
}

// A read without rate-limit figures keeps the last ones seen; one with them
// replaces those windows and is saved for the next session.
const saveLimits = async ($: EngineInterface, fresh: CtxLimit[]) => {
  if (!fresh.length) return
  const merged = await update($, limitsAtom, prev => [...prev.filter(p => !fresh.some(f => f.label === p.label)), ...fresh])
  await $.store.set(LIMITS_KEY, merged)
}

const loadLimits = async ($: EngineInterface) => {
  if ((await read($, limitsAtom)).length) return
  await adoptSaved($)
}

let hasWarned = false

// Another session's read lands in the store; take its figures as our own.
const adoptSaved = async ($: EngineInterface) => {
  const saved = await $.store.get(LIMITS_KEY)
  if (!Array.isArray(saved)) return
  const valid = saved.filter(
    (l): l is CtxLimit => typeof l?.label === 'string' && typeof l?.percent === 'number',
  )
  if (valid.length) await update($, limitsAtom, () => valid)
}

// Seconds or an HTTP date, as Retry-After allows; undefined when absent or unreadable.
const retryAfterMs = (header: string | undefined, now: number) => {
  if (!header) return undefined
  const secs = Number(header)
  if (Number.isFinite(secs)) return Math.max(0, secs * 1000)
  const at = Date.parse(header)
  return Number.isNaN(at) ? undefined : Math.max(0, at - now)
}

// Plan usage straight from the account, the way /usage reads it, so the
// boxes stay current between replies and while idle. Subscription logins
// only: an API key has no plan windows.
const fetchLimits = async ($: EngineInterface) => {
  const now = await $.clock.now()
  const nextAt = Number((await $.store.get(USAGE_NEXT_KEY)) ?? 0)
  if (now < nextAt) return adoptSaved($)
  // Claim the slot before reading, so sessions starting together don't all read.
  await $.store.set(USAGE_NEXT_KEY, now + USAGE_MIN_GAP_MS)
  const auth = await $.session.authorize()
  if (auth?.kind !== 'bearer') return
  try {
    const res = await $.http.fetch(USAGE_URL, {
      auth: auth.handle,
      headers: { 'anthropic-beta': 'oauth-2025-04-20' },
    })
    if (res.status === 429) {
      // Rate-limited: keep the last figures and wait, quietly; the replies'
      // own rate-limit headers still update the boxes meanwhile.
      const prev = Number((await $.store.get(USAGE_BACKOFF_KEY)) ?? 0)
      const backoff = Math.min(USAGE_BACKOFF_MAX_MS, prev ? prev * 2 : USAGE_MIN_GAP_MS * 2)
      const wait = retryAfterMs(res.headers['retry-after'], now) ?? backoff
      await $.store.set(USAGE_BACKOFF_KEY, backoff)
      await $.store.set(USAGE_NEXT_KEY, now + Math.max(wait, USAGE_MIN_GAP_MS))
      return
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    await $.store.delete(USAGE_BACKOFF_KEY)
    const data = JSON.parse(res.text) as Record<string, { utilization?: unknown; resets_at?: unknown } | null>
    const fresh: CtxLimit[] = []
    for (const [kind, label] of [['five_hour', '5h'], ['seven_day', '7d']] as const) {
      const w = data[kind]
      if (w && typeof w.utilization === 'number') {
        fresh.push({ label, percent: w.utilization, resetsAt: typeof w.resets_at === 'string' ? w.resets_at : undefined })
      }
    }
    await saveLimits($, fresh)
  } catch (err) {
    if (!hasWarned) $.ui.toast(`context-bar: couldn't read plan usage (${err instanceof Error ? err.message : 'error'})`)
    hasWarned = true
  }
}

let lastAt = 0

const throttled = async ($: EngineInterface) => {
  const now = await $.clock.now()
  if (now - lastAt < THROTTLE_MS) return
  lastAt = now
  await refresh($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: COMMAND,
      description: 'Toggle the context usage bar above the prompt',
    })
    const ran = await next(e)
    void refresh($)
    await loadLimits($)
    void fetchLimits($)
    $.clock.every(USAGE_POLL_MS, () => void fetchLimits($))

    return ran
  })

  on('command.run', { command: COMMAND }, async $ => {
    const hidden = await update($, isHidden, h => !h)
    if (!hidden) await refresh($)

    return { text: hidden ? 'Context bar hidden.' : 'Context bar shown.' }
  }).catch(() => ({ text: "context-bar: couldn't toggle the bar." }))

  on('session.append', async ($, e, next) => {
    const ran = await next(e)
    if (!e.agentId && (e.door === 'response' || e.door === 'tool-result' || e.door === 'compaction')) {
      void throttled($).catch(() => undefined)
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('session.compact', async ($, e, next) => {
    const ran = await next(e)
    void refresh($).catch(() => undefined)

    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const ran = await next(e)
    lastAt = await $.clock.now()
    void refresh($)

    return ran
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isHidden))) return next(e)
    const snap = await read($, snapshot)
    if (!snap || snap.max <= 0) return next(e)

    const els = $.ui.resolve(e)
    const { Box, Text } = els
    // Only the remote surfaces have Svg; the terminal just skips the walker.
    const Svg = 'Svg' in els ? els.Svg : undefined
    const cols = e.props.bodyColumns
    const stripPx = Math.round(cols * DESKTOP_CELL_PX)
    const width = Math.max(16, Math.min(64, cols - 46))
    const cells = allocate(snap.segments, snap.max, width)

    // Severity is measured against the compaction point, since that is the wall.
    const pct = snap.compactAt ? (snap.used / snap.compactAt) * 100 : snap.percent
    const pctColor = severity(pct)
    // The real clock, not the snapshot's: it phases the animation and the reset countdowns.
    const now = await $.clock.now()
    const stage = Svg ? stageFrame(stripPx, RAICHU_SEED, now) : undefined
    if (stage && !wakes.has(stage.nextAt)) {
      wakes.add(stage.nextAt)
      $.clock.after(Math.max(50, stage.nextAt - now + 30), () => {
        wakes.delete(stage.nextAt)
        $.ui.invalidate('ui.render')
      })
    }
    const used = snap.segments.filter(s => s.kind === 'used' && s.tokens > 0)
    const free = snap.segments.find(s => s.kind === 'free')
    const limits = await read($, limitsAtom)
    // The fixed slots first, then any other window (a gateway's spend limit).
    const slots = [
      ...LIMIT_SLOTS.map(label => ({ label, limit: limits.find(l => l.label === label) })),
      ...limits.filter(l => !LIMIT_SLOTS.includes(l.label)).map(l => ({ label: l.label, limit: l as CtxLimit | undefined })),
    ]

    return (
      <Box flexDirection="column">
        {Svg && (
          <Svg
            source={stage?.svg ?? `<svg xmlns="http://www.w3.org/2000/svg" width="${stripPx}" height="${STAGE_H}"/>`}
            alt="Raichu wandering and chased by Charizard, with Pokémon scenes in between"
            height={STAGE_H}
          />
        )}
        <Box>
          <Text wrap="truncate">
            {snap.segments.map((s, i) =>
              cells[i]! > 0 ? (
                <Text
                  color={s.kind === 'free' ? undefined : s.color}
                  dimColor={s.kind !== 'used'}
                >
                  {(s.kind === 'used' ? '█' : s.kind === 'buffer' ? '▒' : '░').repeat(cells[i]!)}
                </Text>
              ) : null,
            )}
            <Text> </Text>
            <Text bold color={pctColor}>{Math.round(snap.percent)}%</Text>
            <Text> </Text>
            <Text bold color={C.used}>{fmt(snap.used)}</Text>
            <Text dimColor>/{fmt(snap.max)}</Text>
            {snap.compactAt !== undefined && (
              <Text>
                <Text dimColor>{'   ·   '}compacts @</Text>
                <Text color={C.compact}>{fmt(snap.compactAt)}</Text>
              </Text>
            )}
          </Text>
        </Box>
        <Box flexDirection="row" alignItems="center" columnGap={1}>
          {slots.map(({ label, limit }) => {
            const hue = LIMIT_HUE[label]
            // A window whose reset has passed has started over: its old figure no longer holds.
            const isPast = !!limit?.resetsAt && Date.parse(limit.resetsAt) <= now
            const known = limit && !isPast ? limit : undefined
            const reset = known ? untilReset(known.resetsAt, now) : ''
            return (
              <Box key={label} borderStyle="round" borderColor={hue} paddingX={1} flexShrink={0}>
                <Text>
                  <Text bold color={hue}>{label}</Text>
                  <Text>{'  '}</Text>
                  {known ? (
                    <Text bold color={severity(known.percent)}>{+known.percent.toFixed(1)}%</Text>
                  ) : (
                    <Text dimColor>--%</Text>
                  )}
                  <Text>{'  '}</Text>
                  {reset ? <Text color={hue}>↻ {reset}</Text> : <Text dimColor>↻ --</Text>}
                </Text>
              </Box>
            )
          })}
          <Box flexShrink={1}>
            <Text wrap="wrap">
            {used.map(s => (
              <Text>
                <Text color={s.color}>■</Text>
                <Text> {s.label} </Text>
                <Text bold color={s.color}>{fmt(s.tokens)}</Text>
                <Text>{'  '}</Text>
              </Text>
            ))}
            {free && (
              <Text>
                <Text dimColor>░ free </Text>
                <Text bold color={C.free}>{fmt(free.tokens)}</Text>
              </Text>
            )}
            </Text>
          </Box>
        </Box>
      </Box>
    )
  })
}
