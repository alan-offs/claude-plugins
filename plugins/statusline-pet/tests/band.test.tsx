import { expect, mock, test } from 'claude-code/testing'

import {
  ACTS, ACT_LINES, ACT_WIDTH, LINES, NOEL_ACTS, drawAct, drawPet, isDrawable, modelName, momentLines, perform, petSvg, speak, timeLeft,
} from '../hooks/register'

const DEC = Date.UTC(2026, 11, 24, 12)
const BAND = {
  plugin: 'statusline-pet',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false,
    maxRows: 12, bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 12 }, view: {},
  },
} as const

// Hooks here stand for the engine beneath the mod.
function engine(on: any, calls: string[] = []) {
  on('session.cwd', () => ({ value: '/work/app' }))
  on('session.model', () => ({ value: 'claude-opus-5-6[1m]' }))
  on('session.usage', () => ({ value: {
    startedAt: 0,
    context: { tokens: 84_000, window: 200_000, percent: 42 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 35, resetsAt: new Date(DEC + 2 * 3600_000).toISOString() },
      { kind: 'seven_day', percentUsed: 81.4 },
    ],
    cost: { usd: 1.234 },
    promptCache: { isWarm: true, ttl: '1h', expiresAt: DEC + 12 * 60_000 },
  } }))
  on('process.run', (_: any, e: any) => {
    const line = JSON.stringify(e)
    calls.push(line)
    const stdout = line.includes('symbolic-ref') ? 'feature/x\n'
      : line.includes('porcelain') ? ' M a\n'
      : ' 2 files changed, 153 insertions(+), 152 deletions(-)\n'
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('session.state', (_: any, e: any) => ({ status: e.status }))
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', (_: any, e: any) => ({ text: e.text ?? '' }))
}

test('the desktop band shows every figure and the hat in December', async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await clock.advance(1000)
  for (const text of [/Opus 5\.6/, /^app$/, /feature\/x ✗/, /\+153/, /-152/, /42% 84k\/200k/,
    /\$1\.23 est\./, /cache warm 11m/, /35%/, /1h 59m/, /81%/, /Merry Noel/]) {
    const found = await ui.find({ type: 'Text', text })
    expect(`${text} ${found !== undefined && found !== null}`).toBe(`${text} true`)
  }
  await ui.unmount()
})

test('snow falls in December and its markup holds still between frames', async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const snow = async () =>
    ((await ui.findAll({ type: 'Svg' })).find((each: any) => each.props.alt === 'Falling snow') as any)?.props.source
  await clock.advance(1000)
  const first = await snow()
  expect(typeof first).toBe('string')
  await clock.advance(3000)
  expect(await snow()).toBe(first)
  await ui.unmount()
})

test('a terminal turned off draws nothing of the mod and runs no git', { options: { terminal: 'off' } }, async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  const calls: string[] = []
  engine(on, calls)
  on('ui.render', ($: any, e: any) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await clock.advance(30_000)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  expect(calls.length).toBe(0)
  await ui.unmount()
})

test('no hat outside December', async ($, on) => {
  const clock = mock.clock(on, { now: Date.UTC(2027, 5, 10) })
  engine(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await clock.advance(1000)
  expect(await ui.find({ type: 'Text', text: /Merry Noel/ }) ?? null).toBe(null)
  const alts = (await ui.findAll({ type: 'Svg' })).map((each: any) => each.props.alt)
  expect(alts.includes('Falling snow')).toBe(false)
  await ui.unmount()
})

test('the pose follows the session: waiting, then done, then idle', async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const color = async () => {
    const svg = (await ui.findAll({ type: 'Svg' })).find((each: any) => each.props.alt.startsWith('Claude pet'))
    return /fill="(#\w+)"/.exec((svg as any)?.props?.source ?? '')?.[1]
  }
  await clock.advance(1000)
  expect(await color()).toBe('#af875f')
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as any)
  await clock.advance(1000)
  expect(await color()).toBe('#e0b83c')
  await $.session.state({ status: 'idle' } as any)
  await $.turn.complete({ turnId: 't', reason: 'answer', text: 'ok' } as any)
  await clock.advance(1000)
  expect(await color()).toBe('#5fb878')
  await clock.advance(11_000)
  expect(await color()).toBe('#af875f')
  await ui.unmount()
})

test('every pet row is nine cells', () => {
  for (const pose of ['idle', 'thinking', 'reading', 'editing', 'running', 'waiting', 'done', 'error', 'poked', 'grumpy'] as const)
    for (let frame = 0; frame < 12; frame++)
      for (const row of drawPet(pose, frame)) expect([...row].length).toBe(9)
})

test('every act keeps its width and two colors a cell, so a terminal shows it as painted', () => {
  for (const [pose, acts] of [...Object.entries(ACTS), ['idle', NOEL_ACTS]] as any)
    for (const act of acts)
      for (let frame = 0; frame < 12; frame++) {
        expect(`${act} ${frame} ${isDrawable(pose, act, frame)}`).toBe(`${act} ${frame} true`)
        for (const pieces of drawAct(pose, act, frame))
          expect([...pieces.map(({ cells }) => cells).join('')].length).toBe(ACT_WIDTH)
      }
})

test('an act holds for a while, changes with the pose, and never repeats at once', () => {
  let last = perform(null, 'idle', 0)
  expect(perform(last, 'idle', 11_000)).toBe(last)
  expect(perform(last, 'editing', 1000).pose).toBe('editing')
  const seen = new Set([last.act])
  for (let turn = 1; turn <= 300; turn++) {
    const next = perform(last, 'idle', turn * 12_000)
    expect(next.act === last.act).toBe(false)
    seen.add(next.act)
    last = next
  }
  expect(seen.size).toBe(ACTS.idle.length)
})

test('every act moves', () => {
  for (const [pose, acts] of [...Object.entries(ACTS), ['idle', NOEL_ACTS]] as any)
    for (const act of acts) {
      const frames = new Set(Array.from({ length: 12 }, (_, frame) => JSON.stringify(drawAct(pose, act, frame))))
      expect(`${act} ${frames.size > 1}`).toBe(`${act} true`)
    }
})

test('the festive acts come only in December', () => {
  const seen = (isNoel: boolean) => {
    const acts = new Set<string>()
    let last = perform(null, 'idle', 0, isNoel)
    for (let turn = 1; turn <= 500; turn++) {
      last = perform(last, 'idle', turn * 12_000, isNoel)
      acts.add(last.act)
    }
    return NOEL_ACTS.filter(act => acts.has(act)).length
  }
  expect(seen(true)).toBe(NOEL_ACTS.length)
  expect(seen(false)).toBe(0)
})

test('every line is said once and fits its bubble', () => {
  const lines = [...Object.values(LINES), ...Object.values(ACT_LINES)].flat() as string[]
  expect(new Set(lines).size).toBe(lines.length)
  for (const line of lines) expect(`${line} ${line.length <= 42}`).toBe(`${line} true`)
})

test('words about an act leave with it', () => {
  const about = { pose: 'idle', line: 'Shh, you will scare the fish.', at: 0, act: 'fishing' } as const
  expect(speak(about, 'idle', 12_000, false, 0, 'fishing')).toBe(about)
  expect(speak(about, 'idle', 12_000, false, 0, 'yoga') === about).toBe(false)
})

test('the pet knows the hour and the day', () => {
  // Tuesday noon says nothing special; Friday night does.
  expect(momentLines(new Date(2027, 5, 8, 12).getTime()).length).toBe(0)
  expect(momentLines(new Date(2027, 5, 11, 23).getTime()).some(line => /Friday/.test(line))).toBe(true)
})

test('names and times', () => {
  expect(modelName('claude-haiku-4-5-20251001')).toBe('Haiku 4.5')
  expect(modelName('custom')).toBe('custom')
  expect(timeLeft(4 * 86_400_000 + 3_600_000, 0)).toBe('4d 1h')
  expect(timeLeft(0, 5)).toBe('now')
})

test('the head and body touch: no empty strip across the pet', () => {
  const ys = new Set([...petSvg('idle', 0, false).matchAll(/ y="(\d+)"/g)].map(m => Number(m[1])))
  for (const y of [0, 2, 4, 6, 8]) expect(ys.has(y)).toBe(true)
})

test('the company logo always shows, its name where there is room', async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  for (const [bodyColumns, hasName] of [[120, true], [70, false]] as const) {
    const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns }, surface: 'desktop' })
    await clock.advance(1000)
    const alts = (await ui.findAll({ type: 'Svg' })).map((each: any) => each.props.alt)
    expect(alts.includes('Offspring Digital logo')).toBe(true)
    expect(!!(await ui.find({ type: 'Text', text: /^Offspring Digital$/ }))).toBe(hasName)
    await ui.unmount()
  }
})

test('the pet talks on the desktop', async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await clock.advance(1000)
  const words = await ui.find({ type: 'Text', text: /[a-z].*[.!?]$/ })
  expect((words as any)?.props.color).toBe('#1c1c1c')
  const bubbles = await ui.findAll({ type: 'Box' })
  expect(bubbles.some((each: any) => each.props.borderStyle === 'round')).toBe(true)
  await ui.unmount()
})

test('a line holds while tools flicker, and an urgent one comes at once', () => {
  const first = speak(null, 'thinking', 0, false, 0)
  expect(speak(first, 'reading', 1000, false, 0)).toBe(first)
  expect(speak(first, 'waiting', 1000, false, 0).pose).toBe('waiting')
  expect(speak(first, 'reading', 4000, false, 0).pose).toBe('reading')
  for (let i = 0; i < 50; i++)
    expect(speak(first, 'thinking', 9000, false, 0).line === first.line).toBe(false)
})

const TERMINAL_FIGURES = [/Opus 5\.6/, /feature\/x/, /\+153/, /42% 84k\/200k/, /\$1\.23 est\./, /35%/, /81%/]

test('a terminal shows the pet, its bubble and every figure', async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await clock.advance(1000)
  for (const text of [/[▐▟][█▛]/, /◄/, /Merry Noel/, /Offspring Digital/, /⣰⣉⣀⣀⣀⣠⠊⠁/, ...TERMINAL_FIGURES]) {
    const found = await ui.find({ type: 'Text', text })
    expect(`${text} ${!!found}`).toBe(`${text} true`)
  }
  await ui.unmount()
})

test('a terminal set to pet leaves the figures out', { options: { terminal: 'pet' } }, async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await clock.advance(1000)
  expect(!!(await ui.find({ type: 'Text', text: /◄/ }))).toBe(true)
  for (const text of TERMINAL_FIGURES) expect(!!(await ui.find({ type: 'Text', text }))).toBe(false)
  await ui.unmount()
})

test('a wide terminal colors the latest request and the cost', async ($, on) => {
  const clock = mock.clock(on, { now: DEC })
  engine(on)
  on('turn.step', async function* (_: any, e: any) {
    return {
      turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn',
      usage: {
        model: 'm', input_tokens: 4, cache_read_input_tokens: 221_000,
        cache_creation_input_tokens: 24, output_tokens: 449,
      },
    }
  } as any)
  for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 } as any)) void _
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 140 }, surface: 'terminal' })
  await clock.advance(1000)
  for (const [text, color] of [
    [/^4$/, '#5f9df7'], [/^221k$/, '#5fb878'], [/^24$/, '#d9b13b'], [/^449$/, '#e07ab0'], [/est\./, '#d7963c'],
  ] as const) {
    const found = (await ui.find({ type: 'Text', text })) as any
    expect(`${text} ${found?.props.color}`).toBe(`${text} ${color}`)
  }
  await ui.unmount()
})

for (const surface of ['terminal', 'desktop'] as const)
  test(`a click on the pet gets an answer, and too many annoy it (${surface})`, async ($, on) => {
    const clock = mock.clock(on, { now: DEC })
    engine(on)
    const ui = await $.ui.mount({ ...BAND, surface })
    await clock.advance(1000)
    const says = async (lines: readonly string[]) => {
      const texts = (await ui.findAll({ type: 'Text' })).map((each: any) => (each.text ?? '').trim())
      return texts.some((text: string) => lines.includes(text))
    }
    const press = () => $.ui.press({ plugin: 'statusline-pet', key: 'pet' } as any)
    await press()
    expect(await says(LINES.poked)).toBe(true)
    for (let click = 0; click < 4; click++) await press()
    expect(await says(LINES.grumpy)).toBe(true)
    await clock.advance(6000)
    expect(await says([...LINES.poked, ...LINES.grumpy])).toBe(false)
    await ui.unmount()
  })
