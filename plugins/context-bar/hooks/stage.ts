import { SPRITES } from './sprites'
import { SCENES } from './scenes'
import { Actor, FLAMES, STAGE_H, anim, rng, skin, type Episode, type Key } from './actor'

export { STAGE_H } from './actor'

type Face = 1 | -1

const WALK = 38 // px per second
const RUN = 105
const FLY_IN = 70
const RUN_CYCLE = 2.2 // the walk cycle plays this much faster while running
const HOVER_S = 0.18 // a beat in place before the first burst
const FLAME_GAP = 6 // px the flame's tip stays behind Raichu: close, never touching
const SVG_LIMIT = 131072 // the Svg element's cap on `source`
const MIN_SCENE_W = 360 // narrower than this, Raichu wanders alone

// How high Charizard flies: its top at the strip's top, less room for its bob.
const FLY_BOB = 2
const FLY_ALT = STAGE_H - SPRITES.charizard.h - FLY_BOB

// Raichu wanders for about `budget` seconds (walks of random length, idles,
// look-arounds, hops, sits and turns, turning back at the edges), then
// Charizard swoops in at the next edge and chases it off the far one. Raichu
// starts on stage (`enter` 0) or walks in from the edge `enter` names.
const wander = (width: number, rand: () => number, budget: number, enter: Face | 0): Episode => {
  const between = (a: number, b: number) => a + rand() * (b - a)
  const A = SPRITES.raichu.anim
  const T = SPRITES.raichu.ticks
  const walkA = anim('raichu', 'walk')
  const idleA = anim('raichu', 'idle')
  const frontA = anim('raichu', 'idleFront')

  const rw = SPRITES.raichu.w
  const R = new Actor(skin('raichu'), enter === 0 ? 0 : enter === 1 ? width + 2 : -rw - 2)
  const park = -SPRITES.charizard.w - 120
  const C = new Actor(skin('charizard'), park)
  C.alt = FLY_ALT
  const flapA = anim('charizard', 'flap')
  const maxX = Math.max(0, width - rw)
  let dir: Face = enter === 1 ? -1 : 1

  const idle = (secs: number, face: Face = dir) => {
    R.turnTo(face)
    R.hold(idleA, secs)
  }
  const front = (secs: number) => R.hold(frontA, secs)
  const walkTo = (to: number) => R.moveTo(Math.max(0, Math.min(maxX, to)), WALK, walkA)
  const turn = () => {
    dir = dir === 1 ? -1 : 1
    idle(between(0.3, 0.6))
  }
  const hop = () => R.hop(frontA)
  const sit = () => {
    const sitT = [T.sit[0]]
    R.once({ seq: A.sit.slice(0, 2), ticks: sitT })
    R.hold({ seq: [A.sit[2]], ticks: sitT }, between(2.5, 6))
    R.once({ seq: [A.sit[1], A.sit[0]], ticks: sitT })
  }

  // Charizard swoops in through the air at the edge Raichu stands on (`side` 1
  // right, -1 left), breathes fire and chases it off the far edge.
  const chase = (side: Face) => {
    const cw = C.w
    const away: Face = side === 1 ? -1 : 1

    idle(0.15, side)
    hop()
    const runFrom = R.x
    const runAt = R.at
    const runTo = side === 1 ? -rw - 4 : width + 4
    const raichuAt = (t: number) => runFrom + away * RUN * (t - runAt)

    // Where Charizard must be for its flame tip to sit FLAME_GAP behind
    // Raichu's back (crop edges, so the tail counts as Raichu too).
    const reach = FLAMES.reach
    const charizardFor = (rx: number) => (side === 1 ? rx + rw + FLAME_GAP - cw + reach : rx - FLAME_GAP - reach)

    // The first burst comes once that spot is in view at the edge; from then
    // on Charizard flies at Raichu's own speed, so the gap never closes.
    const inView = side === 1 ? width - cw * 0.75 : -cw * 0.25
    const fireAt = Math.max(runAt + 0.2, runAt + Math.abs(charizardFor(runFrom) - inView) / RUN)
    const fireFrom = charizardFor(raichuAt(fireAt))
    const fireTo = side === 1 ? -cw - 4 : width + 4

    C.waitUntil(runAt - 0.43)
    C.teleport(side === 1 ? width + 2 : -cw - 2)
    const arriveBy = fireAt - HOVER_S
    const swoop = Math.abs(fireFrom - C.x)
    C.waitUntil(Math.max(C.at, arriveBy - swoop / FLY_IN))
    C.moveTo(fireFrom, swoop / Math.max(0.05, arriveBy - C.at), flapA, 1, FLY_BOB)
    C.turnTo(away)
    C.hold(flapA, HOVER_S)
    C.breathe(C.at, Math.abs(fireTo - fireFrom) / RUN)
    C.moveTo(fireTo, RUN, flapA, 1, FLY_BOB)
    C.hide()

    R.moveTo(runTo, RUN, walkA, RUN_CYCLE)
    R.hide()
  }

  if (enter !== 0) {
    walkTo(enter === 1 ? maxX - between(40, 160) : between(40, 160))
    idle(between(0.5, 1))
  }
  while (R.at < budget) {
    walkTo(R.x + dir * between(40, 260))
    if (R.x <= 0 || R.x >= maxX) {
      idle(between(0.4, 1.2))
      turn()
      continue
    }
    const roll = rand()
    if (roll < 0.33) continue
    if (roll < 0.52) {
      idle(between(1.2, 3.5))
    } else if (roll < 0.68) {
      front(between(1, 2))
      R.turnTo(rand() < 0.5 ? -1 : 1)
      R.hold({ seq: A.glance, ticks: [60] }, between(0.6, 1.2))
      front(between(0.5, 1))
      if (rand() < 0.5) turn()
      else idle(between(0.3, 0.6))
    } else if (roll < 0.78) {
      front(between(0.4, 0.8))
      const hops = 1 + Math.floor(rand() * 3)
      for (let i = 0; i < hops; i++) hop()
      idle(between(0.3, 0.6))
    } else if (roll < 0.92) {
      idle(between(0.3, 0.8))
      sit()
      front(between(0.5, 1))
      if (rand() < 0.4) turn()
    } else {
      turn()
    }
  }
  // Time's up: on to the edge ahead, where Charizard is waiting.
  walkTo(dir === 1 ? maxX : 0)
  const side: Face = R.x >= maxX ? 1 : -1
  idle(between(0.3, 0.6), side)
  chase(side)
  return { total: Math.max(R.at, C.at) + 0.4, actors: [C, R] }
}

const k = (t: number) => +t.toFixed(4)

// The value a discrete timeline holds at `t` (the last change at or before it).
const valueAt = <V>(keys: Key<V>[], t: number) => {
  let v = keys[0]!.v
  for (const key of keys) {
    if (key.t > t) break
    v = key.v
  }
  return v
}

// A discrete timeline cut to [t0, t1), starting with the value held at t0.
const sliceDiscrete = <V>(keys: Key<V>[], t0: number, t1: number): Key<V>[] => [
  { t: t0, v: valueAt(keys, t0) },
  ...keys.filter(key => key.t > t0 && key.t < t1),
]

// Where a linear timeline is at `t`.
const lerpAt = (keys: Key<[number, number]>[], t: number): [number, number] => {
  let i = 0
  while (i + 1 < keys.length && keys[i + 1]!.t <= t) i++
  const a = keys[i]!
  const b = keys[i + 1]
  if (!b || t <= a.t || b.t <= a.t) return a.v
  const f = (t - a.t) / (b.t - a.t)
  return [a.v[0] + (b.v[0] - a.v[0]) * f, a.v[1] + (b.v[1] - a.v[1]) * f]
}

const sliceLinear = (keys: Key<[number, number]>[], t0: number, t1: number): Key<[number, number]>[] => [
  { t: t0, v: lerpAt(keys, t0) },
  ...keys.filter(key => key.t > t0 && key.t < t1),
  { t: t1, v: lerpAt(keys, t1) },
]

// A discrete timeline as SMIL keyTimes/values over a window of `dur` seconds
// from `t0`, collapsing repeats and changes that round to the same instant
// (the later wins).
const discrete = <V>(keys: Key<V>[], t0: number, dur: number, show: (v: V) => string) => {
  const times: number[] = []
  const values: string[] = []
  for (const { t, v } of keys) {
    const value = show(v)
    if (values[values.length - 1] === value) continue
    const key = k((t - t0) / dur)
    if (times.length && times[times.length - 1] === key) values[values.length - 1] = value
    else {
      times.push(key)
      values.push(value)
    }
  }
  times[0] = 0
  return { keyTimes: times.join(';'), values: values.join(';') }
}

// Every animation starts at BEGIN, swapped per draw for a negative offset, so a
// redraw (the surface reloads the SVG) resumes where the clock says it is. Each
// plays once and holds its last value, should the next redraw come late. The
// token is as long as the offsets it stands for, so the size check holds.
const BEGIN = '__BEGIN__'
const ANIM = (dur: number) => `dur="${dur.toFixed(3)}s" begin="${BEGIN}" fill="freeze"`

const showWhen = <V>(keys: Key<V>[], t0: number, dur: number, is: (v: V) => boolean, art: string) => {
  const { keyTimes, values } = discrete(keys, t0, dur, v => (is(v) ? 'inline' : 'none'))
  if (values === 'none') return ''
  if (values === 'inline') return art
  return `<g display="none"><animate attributeName="display" calcMode="discrete" ${ANIM(dur)} keyTimes="${keyTimes}" values="${values}"/>${art}</g>`
}

// One actor over the window [t0, t1): a translate for where it is (anchored at
// its centre), a flip for which way it faces, and each frame it shows in the
// window, toggled on the timeline. Empty when it never shows there.
const drawActor = (a: Actor, t0: number, t1: number) => {
  const frames = sliceDiscrete(a.frames, t0, t1)
  if (!frames.some(f => f.v >= 0)) return ''
  const { w, h, art } = a.skin
  const base = STAGE_H - h
  const dur = t1 - t0

  const moves: { key: number; v: string }[] = []
  for (const { t, v } of sliceLinear(a.moves, t0, t1)) {
    const key = k((t - t0) / dur)
    const value = `${Math.round(v[0] + w / 2)} ${Math.round(base + v[1])}`
    if (moves.length && moves[moves.length - 1]!.key === key) moves[moves.length - 1]!.v = value
    else moves.push({ key, v: value })
  }
  moves[moves.length - 1]!.key = 1
  // A run of the same place needs only its ends.
  const kept = moves.filter((m, i) => i === 0 || i === moves.length - 1 || m.v !== moves[i - 1]!.v || m.v !== moves[i + 1]!.v)
  const translate = kept.every(m => m.v === kept[0]!.v)
    ? `<g transform="translate(${kept[0]!.v})">`
    : `<g><animateTransform attributeName="transform" type="translate" ${ANIM(dur)} keyTimes="${kept.map(m => m.key).join(';')}" values="${kept.map(m => m.v).join(';')}"/>`

  const faces = discrete(sliceDiscrete(a.faces, t0, t1), t0, dur, v => `${v} 1`)
  const flip = faces.values.includes(';')
    ? `<g><animateTransform attributeName="transform" type="scale" calcMode="discrete" ${ANIM(dur)} keyTimes="${faces.keyTimes}" values="${faces.values}"/>`
    : `<g transform="scale(${faces.values})">`
  const used = [...new Set(frames.map(f => f.v).filter(f => f >= 0))]
  const body = used.map(i => showWhen(frames, t0, dur, v => v === i, art[i]!)).join('')
  const flames = sliceDiscrete(a.flames, t0, t1)
  const fire = flames.some(f => f.v >= 0) ? FLAMES.art.map((f, i) => showWhen(flames, t0, dur, v => v === i, f)).join('') : ''

  return `${translate}${flip}<g transform="translate(${-w / 2} 0)">${body}${fire}</g></g></g>`
}

// The strip as drawn: no wider than the band (the element takes the markup's
// width up to its slot) and always STAGE_H tall, so `slice` keeps it at full
// scale and crops whatever is wider than the band evenly off both ends.
const svgOf = (width: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${STAGE_H}" viewBox="0 0 ${width} ${STAGE_H}" preserveAspectRatio="xMidYMid slice" fill="none" stroke-width="1" shape-rendering="crispEdges">${body}</svg>`

type Chunk = { t0: number; t1: number; svg: string | null }

const thinned = (width: number, ep: Episode, parts: string[]) => {
  let over = svgOf(width, parts.join('')).length - SVG_LIMIT
  const order = parts
    .map((p, i) => ({ i, len: p.length, area: ep.actors[i]!.skin.w * ep.actors[i]!.skin.h }))
    .filter(p => p.len > 0)
    .sort((a, b) => a.area - b.area || b.len - a.len)
  const drop = new Set<number>()
  for (const p of order) {
    if (over <= 0) break
    drop.add(p.i)
    over -= p.len
  }
  return over <= 0 ? svgOf(width, parts.filter((_, i) => !drop.has(i)).join('')) : null
}

// An episode as SVGs of at most SVG_LIMIT characters each: whole if it fits,
// else halved until each half does. A window under a second that still won't
// fit drops its smallest actors (snowflakes, glints, shards) until it does,
// so the strip never goes blank for a moment.
const chunk = (width: number, ep: Episode, t0: number, t1: number, out: Chunk[]) => {
  const parts = ep.actors.map(a => drawActor(a, t0, t1))
  const svg = svgOf(width, parts.join(''))
  if (svg.length <= SVG_LIMIT) out.push({ t0, t1, svg })
  else if (t1 - t0 < 1) out.push({ t0, t1, svg: thinned(width, ep, parts) })
  else {
    const mid = (t0 + t1) / 2
    chunk(width, ep, t0, mid, out)
    chunk(width, ep, mid, t1, out)
  }
  return out
}

type Baked = { start: number; total: number; chunks: Chunk[] }

// The show for one strip width: one episode after another, each a scene or
// Raichu's wander-and-chase, drawn from a shuffled bag so each plays once
// before any repeats. Episodes are baked as the clock reaches them.
export class Show {
  readonly rand: () => number
  private eps: Baked[] = []
  private end = 0
  private n = 0
  private bag: number[] = []
  private last = -2 // nothing yet (-1 is the wander)

  constructor(
    readonly width: number,
    seed: number,
    readonly origin: number,
  ) {
    this.rand = rng(seed)
  }

  // Every episode is drawn from the bag: the scenes and Raichu's wander
  // (index -1), each once per round in a shuffled order, never the same one
  // twice in a row across rounds. Too narrow for the scenes, Raichu alone.
  private bake(): Episode {
    const n = this.n++
    let pick = -1
    if (this.width >= MIN_SCENE_W) {
      if (!this.bag.length) {
        this.bag = [-1, ...SCENES.map((_, i) => i)]
        for (let i = this.bag.length - 1; i > 0; i--) {
          const j = Math.floor(this.rand() * (i + 1))
          ;[this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!]
        }
        // The bag pops from its end; keep the last pick away from it.
        if (this.bag[this.bag.length - 1] === this.last) this.bag.unshift(this.bag.pop()!)
      }
      pick = this.bag.pop()!
      this.last = pick
    }
    if (pick >= 0) return SCENES[pick]!(this.width, this.rand)
    // Raichu starts on stage when it opens the show, else walks in from an edge.
    const enter: Face | 0 = n === 0 ? 0 : this.rand() < 0.5 ? 1 : -1
    return wander(this.width, this.rand, 20 + this.rand() * 25, enter)
  }

  at(sec: number) {
    for (;;) {
      const ep = this.eps.find(e => sec >= e.start && sec < e.start + e.total)
      if (ep) return ep
      // Long unseen (asleep, or nothing drawn): start afresh rather than catch up.
      if (sec - this.end > 60) this.end = sec
      const episode = this.bake()
      const baked = { start: this.end, total: episode.total, chunks: chunk(this.width, episode, 0, episode.total, []) }
      this.end += episode.total
      this.eps = [...this.eps.slice(-2), baked]
    }
  }
}

const shows = new Map<number, Show>()

// A transparent SVG of the stage along a strip `width` px wide, feet on the
// bottom edge so everyone walks on whatever is drawn below, at the point that
// wall-clock `nowMs` falls on, and `nextAt`, the wall-clock time this drawing
// runs out and the stage must be drawn again. `svg` is null where a window was
// too big for the element.
export const stageFrame = (width: number, seed: number, nowMs: number) => {
  let show = shows.get(width)
  if (!show) {
    show = new Show(width, seed + width, nowMs)
    shows.set(width, show)
    if (shows.size > 3) shows.delete(shows.keys().next().value!)
  }
  const sec = (nowMs - show.origin) / 1000
  const ep = show.at(sec)
  const into = sec - ep.start
  const c = ep.chunks.find(c => into < c.t1) ?? ep.chunks[ep.chunks.length - 1]!
  return {
    svg: c.svg?.replaceAll(BEGIN, `-${Math.max(0, into - c.t0).toFixed(2)}s`) ?? null,
    nextAt: show.origin + (ep.start + c.t1) * 1000,
  }
}

// For the preview tool: one episode of each kind, baked as the show would.
export const preview = (width: number, seed: number, which: number) => {
  const rand = rng(seed)
  const ep = which < 0 ? wander(width, rand, 20, 0) : SCENES[which]!(width, rand)
  return chunk(width, ep, 0, ep.total, []).map(c => ({ ...c, svg: c.svg?.replaceAll(BEGIN, '0s') ?? null }))
}
