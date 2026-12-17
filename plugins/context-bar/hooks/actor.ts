import { SPRITES } from './sprites'

export type Face = 1 | -1
export type Key<V> = { t: number; v: V }
// What one actor draws: its frames, each an SVG fragment in a w × h box whose
// bottom edge stands on the ground.
export type Skin = { w: number; h: number; art: readonly string[] }
export type Anim = { seq: readonly number[]; ticks: readonly number[] }
export type Episode = { total: number; actors: Actor[] }

type Sprite = {
  w: number
  h: number
  body: number
  top: number
  anim: Record<string, readonly number[]>
  ticks: Record<string, readonly number[]>
  art: readonly string[]
  // Per frame of a breath or beam: where the mouth is, in sprite pixels.
  mouths?: Record<string, readonly [number, number]>
}
export const SP = SPRITES as unknown as Record<string, Sprite>

export const TICK = 1 / 60
const HOP = 3 // px a hop lifts; fits in the crop's own top margin
const SKY = 14 // px of air above Raichu's head for Charizard to fly in
export const STAGE_H = SPRITES.raichu.h + SKY

// Small seeded PRNG so a given seed and width always bake the same show.
export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export const anim = (mon: string, name: string): Anim => {
  const s = SP[mon]!
  return { seq: s.anim[name]!, ticks: s.ticks[name]! }
}

export const skin = (mon: string): Skin => SP[mon]!

// Pixel art from rows of characters, one colour per character in `pal`
// (anything else is clear): one stroked path per colour, as the sprites are.
export const pix = (rows: readonly string[], pal: Record<string, string>) => {
  const byColor = new Map<string, string[]>()
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x]!
      const color = pal[ch]
      if (!color) {
        x++
        continue
      }
      let end = x + 1
      while (row[end] === ch) end++
      const d = byColor.get(color) ?? []
      d.push(`M${x} ${y}.5h${end - x}`)
      byColor.set(color, d)
      x = end
    }
  })
  return [...byColor].map(([c, d]) => `<path stroke="${c}" d="${d.join('')}"/>`).join('')
}

// A frame redrawn in one colour: the white flash a Pokémon turns as it evolves.
export const silhouette = (mon: string, frame: number, color = '#ffffff'): Skin => {
  const s = SP[mon]!
  return { w: s.w, h: s.h, art: [s.art[frame]!.replace(/stroke="#[0-9a-f]{6}"/g, `stroke="${color}"`)] }
}

// Charizard's three flickering flame shapes, pixel blocks fanning out from its
// mouth along a line angled down from the sky: yellow at the mouth, then
// orange, red at the tip. Blocks snap to a 2px grid so the cone stays crisp.
const FLAME_LEN = 56
const FLAME_ANGLE = (30 * Math.PI) / 180
const FLAME_FLICKER_S = 0.07
export const FLAMES = (() => {
  const { mouth } = SPRITES.charizard
  const rand = rng(77)
  const along = [Math.cos(FLAME_ANGLE), Math.sin(FLAME_ANGLE)] as const
  const across = [-along[1], along[0]] as const
  let reach = 0
  const art = [0, 1, 2].map(() => {
    const byColor = new Map<string, Set<string>>()
    for (let d = 0; d < FLAME_LEN; d += 2) {
      const spread = 1 + d * 0.2
      const share = d / FLAME_LEN
      const color = share < 0.3 ? '#fff3a0' : share < 0.6 ? '#ffb52e' : share < 0.85 ? '#ff6a1f' : '#d8341a'
      for (let s = -Math.floor(spread); s <= spread; s += 2) {
        const edge = Math.abs(s) / (spread + 0.01)
        if (rand() > 0.95 - edge * 0.55 - (share > 0.8 ? 0.3 : 0)) continue
        const x = Math.round((mouth.x + 1 + d * along[0] + s * across[0]) / 2) * 2
        const y = Math.round((mouth.y + d * along[1] + s * across[1]) / 2) * 2
        reach = Math.max(reach, x + 2)
        const blocks = byColor.get(color) ?? new Set<string>()
        blocks.add(`M${x} ${y}h2`)
        byColor.set(color, blocks)
      }
    }
    return [...byColor].map(([c, d]) => `<path stroke="${c}" stroke-width="2" d="${[...d].join('')}"/>`).join('')
  })
  // How far right of Charizard's crop edge (facing right) any flame pixel reaches.
  return { art, reach }
})()

// One sprite or prop on the stage: where it is, which way it faces and which
// frame shows, each as a list of timed changes on its own clock `at`.
export class Actor {
  at = 0
  x: number
  y = 0
  // Height above the ground the actor's feet are at (0 stands on it).
  alt = 0
  face: Face = 1
  frame = -1
  readonly skin: Skin
  readonly w: number
  readonly moves: Key<[number, number]>[]
  readonly frames: Key<number>[] = [{ t: 0, v: -1 }]
  readonly faces: Key<Face>[] = [{ t: 0, v: 1 }]
  readonly flames: Key<number>[] = [{ t: 0, v: -1 }]

  constructor(skin: Skin, x: number, alt = 0) {
    this.skin = skin
    this.x = x
    this.alt = alt
    this.w = skin.w
    this.moves = [{ t: 0, v: [x, -alt] }]
  }

  get cx() {
    return this.x + this.w / 2
  }

  private mark() {
    this.moves.push({ t: this.at, v: [this.x, this.y - this.alt] })
  }

  showAt(t: number, f: number) {
    if (f === this.frame) return
    this.frames.push({ t, v: f })
    this.frame = f
  }

  // Frames of `a` in turn for `secs`, each lasting its ticks / `speed`.
  private play(a: Anim, secs: number, speed = 1) {
    const end = this.at + secs
    for (let t = this.at, i = 0; t < end - 1e-6; i++) {
      this.showAt(t, a.seq[i % a.seq.length]!)
      t += (a.ticks[i % a.ticks.length]! * TICK) / speed
    }
    this.at = end
  }

  turnTo(face: Face) {
    if (face === this.face) return
    this.faces.push({ t: this.at, v: face })
    this.face = face
  }

  waitUntil(t: number) {
    if (t <= this.at) return
    this.mark()
    this.at = t
    this.mark()
  }

  hold(a: Anim, secs: number, speed = 1) {
    this.mark()
    this.play(a, secs, speed)
    this.mark()
  }

  // Each frame of `a` once, at its own ticks.
  once(a: Anim, speed = 1) {
    this.hold(a, duration(a) / speed, speed)
  }

  // Walks (or rolls, or flies) to `to` at `speed` px/s playing `a`, facing the
  // way it goes unless `face` says otherwise (backing off, being pushed).
  moveTo(to: number, speed: number, a: Anim, cycle = 1, bob = 0, face?: Face) {
    if (to === this.x) return
    this.turnTo(face ?? (to > this.x ? 1 : -1))
    this.mark()
    const from = this.x
    const secs = Math.abs(to - from) / speed
    const start = this.at
    if (bob > 0) {
      // A flier rises and dips as it goes.
      for (let s = 0.2, up = true; s < secs; s += 0.2, up = !up)
        this.moves.push({ t: start + s, v: [from + ((to - from) * s) / secs, (up ? -bob : 0) - this.alt] })
    }
    this.play(a, secs, cycle)
    this.x = to
    this.y = 0
    this.mark()
  }

  // Slides to `to` at height `alt` over `secs`, playing `a` if given.
  glide(to: number, alt: number, secs: number, a?: Anim, speed = 1) {
    this.mark()
    if (a) this.play(a, secs, speed)
    else this.at += secs
    this.x = to
    this.alt = alt
    this.mark()
  }

  // A jump to `to` (in place when absent) peaking `height` px up.
  hop(a: Anim, height = HOP, secs = 0.28, to = this.x) {
    this.mark()
    this.moves.push({ t: this.at + secs / 2, v: [(this.x + to) / 2, -height - this.alt] })
    this.play(a, secs)
    this.x = to
    this.mark()
  }

  // A jump to `to` along a smooth arc peaking `height` px over where it
  // takes off and lands (it may land at `land` height), playing `a` once over `secs`.
  leap(a: Anim, height: number, secs: number, to = this.x, land = this.alt) {
    this.mark()
    const [x0, a0] = [this.x, this.alt]
    for (const s of [0.15, 0.3, 0.5, 0.7, 0.85])
      this.moves.push({ t: this.at + secs * s, v: [x0 + (to - x0) * s, -(a0 + (land - a0) * s + height * 4 * s * (1 - s))] })
    this.play(a, secs, duration(a) / secs)
    this.x = to
    this.alt = land
    this.mark()
  }

  hide() {
    this.showAt(this.at, -1)
  }

  // Jumps while hidden; the glide between the two keys is too short to see.
  teleport(x: number, alt = this.alt) {
    this.hide()
    this.mark()
    this.at += 0.02
    this.x = x
    this.alt = alt
    this.mark()
  }

  // Flickers in or out for `secs`: frames of `a` and nothing, in turn.
  blink(a: Anim, secs: number, end: 'in' | 'out', rate = 0.05) {
    this.mark()
    const stop = this.at + secs
    let i = 0
    for (let t = this.at; t < stop - 1e-6; t += rate, i++) this.showAt(t, i % 2 ? -1 : a.seq[0]!)
    this.at = stop
    this.showAt(stop, end === 'in' ? a.seq[0]! : -1)
    this.mark()
  }

  // Flickers Charizard's flame for `secs` from `from`, then puts it out.
  breathe(from: number, secs: number) {
    for (let t = from, i = 0; t < from + secs; t += FLAME_FLICKER_S, i++) this.flames.push({ t, v: i % FLAMES.art.length })
    this.flames.push({ t: from + secs, v: -1 })
  }
}

export const duration = (a: Anim) => a.seq.reduce((sum, _, i) => sum + a.ticks[i % a.ticks.length]! * TICK, 0)
