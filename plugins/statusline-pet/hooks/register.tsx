import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Limit, Pet, Pose, Stats } from '../types'

const FRAME_MS = 1000
const STATS_MS = 10_000
const DONE_MS = 10_000

const pet = atom({ plugin: 'statusline-pet', key: 'pet' } as const, {
  pose: 'idle',
  frame: 0,
  now: 0,
  isNoel: false,
  line: '',
} as Pet)
const stats = atom({ plugin: 'statusline-pet', key: 'stats' } as const, null as Stats | null)

const TOOL_POSE: Record<string, Pose> = {
  Edit: 'editing',
  Write: 'editing',
  NotebookEdit: 'editing',
  Read: 'reading',
  Grep: 'reading',
  Glob: 'reading',
  WebSearch: 'reading',
  WebFetch: 'reading',
  ToolSearch: 'reading',
  AskUserQuestion: 'waiting',
  ExitPlanMode: 'waiting',
}

const POSE_COLOR: Record<Pose, string> = {
  idle: '#af875f',
  thinking: '#d7875f',
  reading: '#d7875f',
  editing: '#d7875f',
  running: '#d7875f',
  waiting: '#e0b83c',
  done: '#5fb878',
  error: '#e5534b',
}

const LINES: Record<Pose, readonly string[]> = {
  idle: [
    'Zzz... five more minutes.',
    "I'm not sleeping, I'm garbage collecting.",
    'Poke me when you need a hero.',
    'Dreaming of green builds...',
    'Will code for snacks.',
    'So quiet. Did we ship it?',
    'Stretch break! You too, human.',
    'I counted all the pixels. Twice.',
  ],
  thinking: [
    'Hmm... let me cook.',
    'Thinking so hard my pixels hurt.',
    'Plot twist incoming...',
    'Consulting my rubber duck.',
    'Big brain time.',
    'Hold on, I had it a second ago.',
    'One does not simply guess.',
  ],
  reading: [
    'Reading... with tiny square eyes.',
    'Who wrote this? Oh. Was it me?',
    'Ooh, a comment! How rare.',
    'Looking for clues, detective style.',
    'I read the docs. Yes, really.',
    'So many files, so few eyes.',
  ],
  editing: [
    'Tap tap tap... art!',
    'Moving semicolons with love.',
    'Trust me, I have two arms.',
    'Tidying up. Mind the wet paint.',
    'Fewer bugs, more hugs.',
    'This line sparks joy. That one, no.',
  ],
  running: [
    'Run, little legs, run!',
    'Gotta go fast!',
    'Cardio day. Again.',
    'Please be green, please be green...',
    'Brb, chasing a process.',
    'Leg day is every day here.',
  ],
  waiting: [
    'Psst! I need you, human.',
    'Hello? Is it me you are looking for?',
    'Your move, boss!',
    'Waving very politely over here.',
    'Yes? No? Maybe? Pick one!',
  ],
  done: [
    'Ta-da!',
    'Nailed it! High five!',
    'Done! Snack time?',
    'And that is how we do it.',
    'Mission accomplished, boss!',
  ],
  error: [
    'Ouch. That was not me. Probably.',
    'Well, that escalated quickly.',
    'Have you tried turning me off and on?',
    'I tripped over the internet.',
  ],
}

const NOEL_LINES = [
  'Ho ho ho! Merry commits!',
  'Is this hat making my code look big?',
  'Dear Santa: zero merge conflicts, please.',
  'Snow outside, no bugs inside.',
  'Never deploy on Christmas Eve!',
] as const

const FULL_LINES = [
  'My brain is getting full. /compact?',
  'So many tokens, so little head.',
] as const

type Said = { pose: Pose; line: string; at: number }

/**
 * What the pet says now. A line stays long enough to be read, though the pose
 * may change every second; one that matters to the person comes at once.
 */
export function speak(
  last: Said | null,
  pose: Pose,
  now: number,
  isNoel: boolean,
  percent: number,
): Said {
  const age = last === null ? Infinity : now - last.at
  const isUrgent = pose === 'waiting' || pose === 'done' || pose === 'error'
  const isDue =
    last === null ||
    (pose === last.pose ? age >= (pose === 'idle' ? 20_000 : 9_000) : isUrgent || age >= 4_000)
  if (!isDue) return last

  const isChatty = pose === 'idle' || pose === 'thinking'
  const lines = [
    ...LINES[pose],
    ...(isNoel && pose === 'idle' ? NOEL_LINES : []),
    ...(percent >= 80 && isChatty ? FULL_LINES : []),
  ].filter(line => line !== last?.line)
  const line = lines[Math.floor(Math.random() * lines.length)] ?? ''
  return { pose, line, at: now }
}

/** The three rows of the pet, nine cells each. */
export function drawPet(pose: Pose, frame: number): [string, string, string] {
  const top = ' ▐▛███▜▌ '
  const mid = '▝▜█████▛▘'
  const legs = '  ▘▘ ▝▝  '
  const shut = ' ▐█████▌ '
  const left = ' ▐▟███▟▌ '
  const right = ' ▐▙███▙▌ '
  const armsTop = '▗▟▛███▜▙▖'
  const armsMid = ' ▜█████▛ '
  const isEven = frame % 2 === 0

  switch (pose) {
    case 'thinking':
      return [[top, left, shut, right][frame % 4] ?? top, mid, legs]
    case 'reading':
      return [isEven ? left : right, mid, legs]
    case 'editing':
      return isEven
        ? ['▗▟▛███▜▌ ', ' ▜█████▛▘', legs]
        : [' ▐▛███▜▙▖', '▝▜█████▛ ', legs]
    case 'running':
      return [top, mid, isEven ? ' ▝▘   ▝▘ ' : '   ▘▘▝▝  ']
    case 'waiting':
      return isEven ? [armsTop, armsMid, legs] : [top, mid, legs]
    case 'done':
      return isEven ? [armsTop, armsMid, '  ▝▘ ▝▘  '] : [top, mid, legs]
    case 'error':
      return [shut, mid, legs]
    case 'idle':
      return [frame % 6 === 0 ? top : shut, mid, legs]
  }
}

// Which quarters of its cell a block character fills:
// 1 upper left, 2 upper right, 4 lower left, 8 lower right.
const QUARTERS: Record<string, number> = {
  ' ': 0, '█': 15, '▌': 5, '▐': 10, '▘': 1, '▝': 2, '▖': 4, '▗': 8,
  '▛': 7, '▜': 11, '▙': 13, '▟': 14,
}

const SCALE = 4

/**
 * The pet as one picture. As text, the app's line spacing would cut it into
 * strips. A quarter cell is one unit wide and two high, as in a terminal.
 */
export function petSvg(pose: Pose, frame: number, hasHat: boolean): string {
  const top = hasHat ? 4 : 0
  const rects: string[] = []
  const rect = (x: number, y: number, w: number, h: number, fill: string) =>
    rects.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`)

  drawPet(pose, frame).forEach((row, index) => {
    for (const half of [0, 1]) {
      const cells = [...row].flatMap(char => {
        const bits = (QUARTERS[char] ?? 0) >> (half * 2)
        return [(bits & 1) !== 0, (bits & 2) !== 0]
      })
      // Neighbours join into one rect, so no seam shows between them.
      for (let x = 0; x < cells.length; x++) {
        if (!cells[x]) continue
        const from = x
        while (cells[x + 1]) x++
        rect(from, top + index * 4 + half * 2, x - from + 1, 2, POSE_COLOR[pose])
      }
    }
  })
  if (hasHat) {
    rect(7, 0, 6, 1, '#d7262b')
    rect(5, 1, 9, 2, '#d7262b')
    rect(3, 3, 12, 1, '#f2f2f2')
    rect(13, frame % 2, 2, 2, '#f2f2f2')
  }

  const height = top + 12
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${18 * SCALE}" height="${height * SCALE}" viewBox="0 0 18 ${height}" shape-rendering="crispEdges">${rects.join('')}</svg>`
}

// The company's round icon, traced from offspringdigital.com's 192px one.
const LOGO_SIZE = 32
export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${LOGO_SIZE}" height="${LOGO_SIZE}" viewBox="0 0 192 192"><circle cx="96" cy="96" r="96" fill="#000"/><path d="M69.7 39.7H146.7L116.7 75.7L146.7 111L116.7 147H39.7L69.7 111L39.7 75.7Z" fill="none" stroke="#fff" stroke-width="7.5" stroke-linejoin="round"/></svg>`

/** The same icon for a terminal, which draws no SVG: its outline in braille dots. */
export const LOGO_ROWS = ['⢀⡠⠋⠉⠉⠉⣉⠏', '⠪⡀⠀⠀⠀⠘⡄⠀', '⠀⠘⡄⠀⠀⠀⠈⡢', '⣰⣉⣀⣀⣀⣠⠊⠁'] as const

/** The speech bubble's tail, pointing left at the pet. */
const tailSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="12" viewBox="0 0 8 12"><path d="M8 0V12L0 6Z" fill="${color}"/></svg>`

const SNOW_HEIGHT = 110

const snowByWidth = new Map<number, string>()

/**
 * Falling snow behind the band, moved by CSS inside the picture: the markup
 * stays the same between frames, so the pet's redraws never restart it. Each
 * flake rests at a place of its own, for where the animation is held still.
 */
export function snowSvg(width: number): string {
  const kept = snowByWidth.get(width)
  if (kept) return kept

  const flakes: string[] = []
  const total = Math.min(60, Math.max(8, Math.round(width / 28)))
  // Golden-ratio steps scatter the flakes evenly without a random number.
  const spread = (index: number, step: number) => (index * step) % 1
  for (let index = 0; index < total; index++) {
    const x = Math.round(((index + spread(index, 0.618)) / total) * width)
    const y = Math.round(spread(index + 1, 0.618) * SNOW_HEIGHT)
    const seconds = (7 + spread(index, 0.382) * 7).toFixed(1)
    const delay = (-spread(index, 0.755) * 14).toFixed(1)
    const opacity = (0.35 + spread(index, 0.451) * 0.4).toFixed(2)
    const shape =
      index % 3 === 0
        ? '<path d="M0-4V4M-3.5-2L3.5 2M-3.5 2L3.5-2" stroke="#a9cdee" stroke-width="1" stroke-linecap="round"/>'
        : `<circle r="${index % 3 === 1 ? 1.2 : 1.8}" fill="#a9cdee"/>`
    flakes.push(
      `<g transform="translate(${x} ${y})" opacity="${opacity}"><g class="f" style="--a:${-y - 6}px;--b:${SNOW_HEIGHT - y + 6}px;animation-duration:${seconds}s;animation-delay:${delay}s">${shape}</g></g>`,
    )
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${SNOW_HEIGHT}" viewBox="0 0 ${width} ${SNOW_HEIGHT}"><style>.f{animation:fall 10s linear infinite}@keyframes fall{from{transform:translate(0,var(--a))}50%{transform:translate(5px,calc((var(--a) + var(--b)) / 2))}to{transform:translate(0,var(--b))}}@media (prefers-reduced-motion:reduce){.f{animation:none}}</style>${flakes.join('')}</svg>`
  snowByWidth.set(width, svg)
  return svg
}

/**
 * One row of a terminal's snow, `width` cells. Flakes fall a row a frame and
 * sway a cell; they pass six rows, of which the band shows four.
 */
export function snowRow(row: number, width: number, frame: number): string {
  const cells = Array<string>(width).fill(' ')
  const total = Math.floor(width / 5)
  for (let index = 0; index < total; index++) {
    const fallen = frame + index * 5 + Math.floor(index / 3)
    if (fallen % 6 !== row) continue
    // Each pass takes a new column, so the same ones do not repeat.
    const pass = Math.floor(fallen / 6)
    const x = (index * 5 + pass * 7 + (row % 2)) % width
    cells[x] = '*·•'.charAt(index % 3)
  }
  return cells.join('')
}

/** `claude-opus-5-6[1m]` reads `Opus 5.6`; an unknown spelling is kept. */
export function modelName(id: string): string {
  const match = /(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2}))?(?!\d)/i.exec(id)
  if (!match) return id
  const [, family = '', major = '', minor] = match
  const name = family.charAt(0).toUpperCase() + family.slice(1).toLowerCase()
  return `${name} ${major}${minor ? `.${minor}` : ''}`
}

export function timeLeft(until: number, now: number): string {
  const minutes = Math.floor((until - now) / 60_000)
  if (minutes < 1) return until > now ? '<1m' : 'now'
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  if (days > 0) return `${days}d ${hours % 24}h`
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

const cacheText = (cache: NonNullable<Stats['cache']>, now: number) =>
  !cache.isWarm ? 'cache cold'
  : cache.expiresAt === null ? 'cache warm'
  : `cache warm ${timeLeft(cache.expiresAt, now)}`

// Middling tones, to read on a dark and a light background alike.
const COST_COLOR = '#d7963c'
const TOKEN_COLOR = { in: '#5f9df7', cr: '#5fb878', cw: '#d9b13b', out: '#e07ab0' }

const levelColor = (percent: number) =>
  percent >= 80 ? '#e5534b' : percent >= 50 ? '#e0963c' : '#5fb878'

const count = (tokens: number) =>
  tokens < 1000 ? `${tokens}` : `${Math.round(tokens / 1000)}k`

async function git($: EngineInterface, cwd: string, args: string[]) {
  try {
    const run = await $.process.run(['git', '--no-optional-locks', ...args], {
      cwd,
      timeoutMs: 5000,
    })
    return run.exitCode === 0 ? run.stdout.trim() : null
  } catch {
    return null
  }
}

// What the session is doing, as the events below leave it.
let status: 'busy' | 'waiting' | 'idle' = 'idle'
let activity: Pose = 'thinking'
let ended: { pose: 'done' | 'error'; at: number } | null = null
let effort: string | null = null
let isStarted = false
let isMeasuring = false
let said: Said | null = null
let request: Stats['request'] = null
let contextPercent = 0

function poseAt(now: number): Pose {
  if (status === 'waiting') return 'waiting'
  if (ended?.pose === 'error') return 'error'
  if (ended && now - ended.at < DONE_MS) return 'done'
  return status === 'busy' ? activity : 'idle'
}

async function animate($: EngineInterface) {
  const now = await $.clock.now()
  const pose = poseAt(now)
  const isNoel = new Date(now).getMonth() === 11
  said = speak(said, pose, now, isNoel, contextPercent)
  const { line } = said
  await update($, pet, () => ({
    pose,
    frame: Math.floor(now / FRAME_MS),
    now,
    isNoel,
    line,
  }))
}

async function measure($: EngineInterface) {
  if (isMeasuring) return
  isMeasuring = true
  try {
    const cwd = await $.session.cwd()
    const [usage, model, branch, porcelain, diff] = await Promise.all([
      $.session.usage(),
      $.session.model(),
      git($, cwd, ['symbolic-ref', '--short', 'HEAD']),
      git($, cwd, ['status', '--porcelain']),
      git($, cwd, ['diff', 'HEAD', '--shortstat']),
    ])
    const limit = (kind: string): Limit | null => {
      const found = usage.rateLimits.find(each => each.kind === kind)
      if (!found) return null
      const at = found.resetsAt ? Date.parse(found.resetsAt) : NaN
      return { percent: found.percentUsed, resetsAt: Number.isNaN(at) ? null : at }
    }
    const cache = usage.promptCache
    const fresh: Stats = {
      model: modelName(model),
      effort,
      folder: cwd.split('/').pop() || cwd,
      branch,
      isDirty: !!porcelain,
      added: Number(/(\d+) insertion/.exec(diff ?? '')?.[1] ?? 0),
      removed: Number(/(\d+) deletion/.exec(diff ?? '')?.[1] ?? 0),
      tokens: usage.context.tokens ?? 0,
      window: usage.context.window,
      percent: usage.context.percent ?? null,
      usd: usage.cost?.usd ?? null,
      cache: cache
        ? { isWarm: cache.isWarm, expiresAt: cache.expiresAt ?? null }
        : null,
      session: limit('five_hour'),
      week: limit('seven_day'),
      request,
    }
    contextPercent = fresh.percent ?? 0
    await update($, stats, () => fresh)
  } finally {
    isMeasuring = false
  }
}

// Timers start with the first drawing, so a session that shows no band pays nothing.
function start($: EngineInterface) {
  if (isStarted) return
  isStarted = true
  $.clock.every(FRAME_MS, () => void animate($).catch(() => {}))
  $.clock.every(STATS_MS, () => void measure($).catch(() => {}))
  $.clock.after(0, () => {
    void animate($).catch(() => {})
    void measure($).catch(() => {})
  })
}

export const register: Register = (on, options) => {
  // How much a terminal shows: `full`, `pet` (beside a statusline of one's own)
  // or `off`. The desktop app always shows it all.
  const terminal = options.terminal ?? 'full'

  on('session.state', ($, e, next) => {
    status = e.status
    return next(e)
  })

  on('turn.start', ($, e, next) => {
    if (!e.agentId) {
      ended = null
      activity = 'thinking'
    }
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (!e.agentId) effort = e.effort === undefined ? null : String(e.effort)
    const response = yield* next(e)
    if (!e.agentId && response.usage) {
      const { usage } = response
      request = {
        input: usage.input_tokens ?? 0,
        read: usage.cache_read_input_tokens ?? 0,
        write: usage.cache_creation_input_tokens ?? 0,
        output: usage.output_tokens ?? 0,
      }
    }
    return response
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId) return next(e)
    activity = TOOL_POSE[e.tool] ?? 'running'
    try {
      return await next(e)
    } finally {
      activity = 'thinking'
    }
  })

  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) {
      const at = await $.clock.now()
      ended =
        e.reason === 'answer' ? { pose: 'done', at }
        : e.reason === 'aborted' ? null
        : { pose: 'error', at }
      activity = 'thinking'
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (isStarted) await measure($).catch(() => {})
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    if (e.surface === 'terminal') {
      if (terminal === 'off' || e.props.maxRows < 4) return next(e)
    } else if (e.surface !== 'desktop') {
      return next(e)
    }

    start($)
    const { pose, frame, now, isNoel, line } = await read($, pet)
    const info = await read($, stats)
    const isEven = frame % 2 === 0
    const lights = isEven
      ? ['#e5534b', '#5fb878', '#e0b83c']
      : ['#e0b83c', '#e5534b', '#5fb878']

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      const color = POSE_COLOR[pose]
      const isWide = e.props.bodyColumns >= 100

      const bar = (percent: number) => {
        const filled = Math.min(10, Math.max(0, Math.round(percent / 10)))
        return (
          <Box flexShrink={0}>
            <Text color={levelColor(percent)}>{'█'.repeat(filled)}</Text>
            <Text dimColor>{'░'.repeat(10 - filled)}</Text>
          </Box>
        )
      }

      const limitRow = (label: string, limit: Limit) => (
        <Box gap={1} flexShrink={0}>
          <Text dimColor>{label}</Text>
          {isWide && bar(limit.percent)}
          <Text color={levelColor(limit.percent)}>{`${Math.round(limit.percent)}%`}</Text>
          {limit.resetsAt !== null && (
            <Text dimColor>{`↻ ${timeLeft(limit.resetsAt, now)}`}</Text>
          )}
        </Box>
      )

      // Snow fills what a row leaves free, so it never lands among the figures.
      // It is held to the right edge, which the rows share, to fall straight.
      const snow = (row: number, right = 0) => (
        <Box height={1} width={0} flexGrow={1} overflow="hidden" justifyContent="flex-end">
          {isNoel && (
            <Box flexShrink={0}>
              <Text color="#8fb8dd">
                {snowRow(row, e.props.bodyColumns, frame).slice(0, e.props.bodyColumns - right)}
              </Text>
            </Box>
          )}
        </Box>
      )

      const twinkle = lights.map(each => <Text color={each}>•</Text>)

      return (
        <Box alignItems="flex-end" gap={1}>
          <Box flexDirection="column" flexShrink={0} width={9}>
            {isNoel && (
              <Box>
                <Text color="#e8e8e8">{' ▗▄'}</Text>
                <Text color="#e8e8e8" backgroundColor="#d70000">{'▄▄▄▄'}</Text>
                <Text color="#e8e8e8">{isEven ? '▌ ' : '▖ '}</Text>
              </Box>
            )}
            {drawPet(pose, frame).map(row => <Text color={color}>{row}</Text>)}
          </Box>

          <Box flexDirection="column" flexGrow={1} flexShrink={1}>
            <Box height={1} gap={2}>
              {!!line && (
                <Box flexShrink={0}>
                  <Text color={color}>◄</Text>
                  <Text color="#1c1c1c" backgroundColor={color}>{` ${line} `}</Text>
                </Box>
              )}
              {isNoel && isWide && (
                <Box gap={1} flexShrink={0}>
                  <Box>{twinkle}</Box>
                  <Text bold color="#e5534b">Merry Noel</Text>
                  <Box>{twinkle}</Box>
                </Box>
              )}
              {snow(0, isWide ? 19 : 0)}
              {isWide && <Box flexShrink={0}><Text bold>Offspring Digital</Text></Box>}
            </Box>

            {terminal === 'full' && info !== null ? (
              <Box height={1} gap={2}>
                <Box flexShrink={0}>
                  <Text bold>{info.effort ? `${info.model} · ${info.effort}` : info.model}</Text>
                </Box>
                {isWide && <Box flexShrink={0}><Text dimColor>{info.folder}</Text></Box>}
                {info.branch !== null && (
                  <Text wrap="truncate-end">{info.isDirty ? `✗ ${info.branch}` : info.branch}</Text>
                )}
                {info.added > 0 && <Box flexShrink={0}><Text color="#5fb878">{`+${info.added}`}</Text></Box>}
                {info.removed > 0 && <Box flexShrink={0}><Text color="#e5534b">{`-${info.removed}`}</Text></Box>}
                {snow(1)}
              </Box>
            ) : <Box height={1}>{snow(1)}</Box>}

            {terminal === 'full' && info !== null ? (
              <Box height={1} gap={2}>
                <Box gap={1} flexShrink={0}>
                  <Text dimColor>Context</Text>
                  {bar(info.percent ?? 0)}
                  <Text>
                    {info.percent === null
                      ? '--'
                      : `${info.percent}% ${count(info.tokens)}/${count(info.window)}`}
                  </Text>
                </Box>
                {info.usd !== null && <Text color={COST_COLOR} wrap="truncate-end">{`$${info.usd.toFixed(2)} est.`}</Text>}
                {info.cache !== null && (
                  <Text color={info.cache.isWarm ? '#5fb878' : '#e5534b'} wrap="truncate-end">
                    {cacheText(info.cache, now)}
                  </Text>
                )}
                {info.request !== null && e.props.bodyColumns >= 125 && (
                  <Box gap={2} flexShrink={0}>
                    {([
                      ['in', info.request.input],
                      ['cr', info.request.read],
                      ['cw', info.request.write],
                      ['out', info.request.output],
                    ] as const).map(([label, tokens]) => (
                      <Box gap={1}>
                        <Text dimColor>{label}</Text>
                        <Text color={TOKEN_COLOR[label]}>{count(tokens)}</Text>
                      </Box>
                    ))}
                  </Box>
                )}
                {snow(2)}
              </Box>
            ) : <Box height={1}>{snow(2)}</Box>}

            {terminal === 'full' && info !== null && (info.session !== null || info.week !== null) ? (
              <Box height={1} gap={2}>
                {info.session !== null && limitRow('Session', info.session)}
                {info.week !== null && limitRow('Weekly', info.week)}
                {snow(3)}
              </Box>
            ) : <Box height={1}>{snow(3)}</Box>}
          </Box>

          {e.props.bodyColumns >= 70 && (
            <Box flexDirection="column" flexShrink={0} width={8}>
              {LOGO_ROWS.map(row => <Text bold>{row}</Text>)}
            </Box>
          )}
        </Box>
      )
    }

    const { Box, Svg, Text } = $.ui.resolve(e)
    // About eight pixels a cell, in steps so a resize seldom redraws the snow.
    const snowWidth = Math.min(2400, Math.ceil((e.props.bodyColumns * 8) / 200) * 200)
    const hasHat = isNoel && e.props.maxRows >= 4

    const bar = (percent: number) => (
      <Box width={12} height={0.3} backgroundColor="promptBorder">
        <Box
          width={`${Math.min(100, Math.max(0, Math.round(percent)))}%`}
          height={0.3}
          backgroundColor={levelColor(percent)}
        />
      </Box>
    )

    const limitRow = (label: string, limit: Limit) => (
      <Box alignItems="center" gap="sm">
        <Text dimColor>{label}</Text>
        {bar(limit.percent)}
        <Text tabular color={levelColor(limit.percent)}>{`${Math.round(limit.percent)}%`}</Text>
        {limit.resetsAt !== null && (
          <Text dimColor tabular>{`↻ ${timeLeft(limit.resetsAt, now)}`}</Text>
        )}
      </Box>
    )

    return (
      <Box position="relative" alignItems="center" gap="lg" width="100%">
        {isNoel && (
          <Box position="absolute" top={0} bottom={0} left={0} right={0} overflow="hidden">
            <Svg
              source={snowSvg(snowWidth)}
              alt="Falling snow"
              width={snowWidth}
              height={SNOW_HEIGHT}
            />
          </Box>
        )}
        <Box flexShrink={0}>
          <Svg
            source={petSvg(pose, frame, hasHat)}
            alt={`Claude pet, ${pose}`}
            width={18 * SCALE}
            height={(hasHat ? 16 : 12) * SCALE}
          />
        </Box>

        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Box alignItems="center" gap="md">
            {!!line && (
              <Box alignItems="center" flexShrink={1}>
                <Svg source={tailSvg(POSE_COLOR[pose])} alt="" width={8} height={12} />
                <Box
                  borderStyle="round"
                  borderColor={POSE_COLOR[pose]}
                  backgroundColor={POSE_COLOR[pose]}
                  paddingX="sm"
                  flexShrink={1}
                >
                  <Text color="#1c1c1c" weight="medium" wrap="truncate-end">{line}</Text>
                </Box>
              </Box>
            )}
            {hasHat && (
              <Box gap="sm" flexShrink={0}>
                <Box>{lights.map(color => <Text color={color}>•</Text>)}</Box>
                <Text bold color="#e5534b">Merry Noel</Text>
                <Box>{lights.map(color => <Text color={color}>•</Text>)}</Box>
              </Box>
            )}
          </Box>
          {info === null && <Text dimColor>Loading…</Text>}
          {info !== null && (
            <Box gap="md">
              <Text bold>{info.effort ? `${info.model} · ${info.effort}` : info.model}</Text>
              <Text dimColor>{info.folder}</Text>
              {info.branch !== null && (
                <Text wrap="truncate-end">{info.isDirty ? `${info.branch} ✗` : info.branch}</Text>
              )}
              {info.added > 0 && <Text tabular color="#5fb878">{`+${info.added}`}</Text>}
              {info.removed > 0 && <Text tabular color="#e5534b">{`-${info.removed}`}</Text>}
            </Box>
          )}
          {info !== null && (
            <Box alignItems="center" gap="md">
              <Box alignItems="center" gap="sm">
                <Text dimColor>Context</Text>
                {bar(info.percent ?? 0)}
                <Text tabular>
                  {info.percent === null
                    ? '--'
                    : `${info.percent}% ${count(info.tokens)}/${count(info.window)}`}
                </Text>
              </Box>
              {info.usd !== null && <Text color={COST_COLOR} tabular>{`$${info.usd.toFixed(2)} est.`}</Text>}
              {info.cache !== null && (
                <Text color={info.cache.isWarm ? '#5fb878' : '#e5534b'}>
                  {cacheText(info.cache, now)}
                </Text>
              )}
            </Box>
          )}
          {info !== null && (info.session !== null || info.week !== null) && (
            <Box alignItems="center" gap="md">
              {info.session !== null && limitRow('Session', info.session)}
              {info.week !== null && limitRow('Weekly', info.week)}
            </Box>
          )}
        </Box>

        <Box flexShrink={0} alignItems="center" gap="sm">
          <Svg source={LOGO_SVG} alt="Offspring Digital logo" width={LOGO_SIZE} height={LOGO_SIZE} />
          {/* A narrow band keeps the figures and the logo, and drops the name. */}
          {e.props.bodyColumns >= 100 && <Text weight="semibold">Offspring Digital</Text>}
        </Box>
      </Box>
    )
  })
}
