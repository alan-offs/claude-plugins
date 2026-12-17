// What every scene builds with: the Stage that records a cast's timelines,
// the Mon (a Pokémon on it), movement helpers and the small common props.
import { Actor, SP, STAGE_H, anim, pix, skin, type Anim, type Episode, type Face, type Skin } from './actor'
import { loop, scaled, still } from './fx'

export { loop, still }

export type Mon = Actor & { mon: string; head: number; body: number }

// ---- Props: small pixel-art pieces drawn in code -------------------------


export const HEART: Skin = {
  w: 7,
  h: 6,
  art: [
    pix(['.XX.XX.', 'XoXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'], { X: '#ff5c8a', o: '#ffd1dc' }),
    pix(['.......', '..X.X..', '.XoXXX.', '..XXX..', '...X...', '.......'], { X: '#ff5c8a', o: '#ffd1dc' }),
  ],
}

export const BANG: Skin = {
  w: 4,
  h: 9,
  art: [pix(['.kk.', 'kYYk', 'kYYk', 'kYYk', '.kk.', '.kk.', '....', 'kYYk', '.kk.'], { Y: '#ffd23f', k: '#7a3b00' })],
}

export const CROWN: Skin = {
  w: 9,
  h: 6,
  art: [pix(['Y...Y...Y', 'YY.YYY.YY', 'YYYYYYYYY', 'YrYYbYYrY', 'YYYYYYYYY', 'ddddddddd'], { Y: '#ffd23f', r: '#ff4d4d', b: '#4da6ff', d: '#c8961e' })],
}

export const FINISH: Skin = {
  w: 4,
  h: 20,
  art: [pix(Array.from({ length: 20 }, (_, y) => ((y >> 1) % 2 ? 'kkww' : 'wwkk')), { k: '#202020', w: '#f2f2f2' })],
}

// Three tiny stars circling a dizzy head, a quarter of their turn apart per frame.
export const STARS: Skin = (() => {
  const W = 17
  const H = 7
  const art = [0, 1, 2, 3].map(f => {
    const rows = Array.from({ length: H }, () => Array<string>(W).fill('.'))
    for (let s = 0; s < 3; s++) {
      const a = ((f * 30 + s * 120) * Math.PI) / 180
      const cx = Math.round(8 + 6 * Math.cos(a))
      const cy = Math.round(3 + 2 * Math.sin(a))
      for (const [dx, dy, c] of [[0, 0, 'w'], [1, 0, 'y'], [-1, 0, 'y'], [0, 1, 'y'], [0, -1, 'y']] as const) {
        const row = rows[cy + dy]
        if (row && cx + dx >= 0 && cx + dx < W) row[cx + dx] = c
      }
    }
    return pix(rows.map(r => r.join('')), { y: '#ffe14d', w: '#ffffff' })
  })
  return { w: W, h: H, art }
})()

// A hit spark: rays from a white centre, long then broken, so it bursts outward.
export const burst = (r: number): Skin => {
  const n = 2 * r + 1
  const frame = (from: number, to: number) => {
    const rows = Array.from({ length: n }, () => Array<string>(n).fill('.'))
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const len = dx && dy ? Math.round(to * 0.7) : to
      for (let d = from; d <= len; d++) rows[r + dy * d]![r + dx * d] = d <= len / 2 ? 'w' : 'y'
    }
    if (from === 0) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) rows[r + dy!]![r + dx!] = 'w'
    return pix(rows.map(row => row.join('')), { w: '#ffffff', y: '#ffd84d' })
  }
  return { w: n, h: n, art: [frame(0, r), frame(Math.ceil(r / 2), r)] }
}
export const SPARK = burst(4)
export const BIG_SPARK = burst(7)

// A glowing ball: white core, `mid` around it, `edge` outside; it pulses.
export const orb = (r: number, mid: string, edge: string): Skin => {
  const n = 2 * r + 1
  const frame = (rr: number) =>
    pix(
      Array.from({ length: n }, (_, y) =>
        Array.from({ length: n }, (_, x) => {
          const d = Math.hypot(x - r, y - r)
          return d <= rr * 0.45 ? 'w' : d <= rr * 0.8 ? 'm' : d <= rr + 0.2 ? 'e' : '.'
        }).join(''),
      ),
      { w: '#ffffff', m: mid, e: edge },
    )
  return { w: n, h: n, art: [frame(r), frame(r - 0.8)] }
}
export const MEW_ORB = orb(5, '#ff9ad5', '#d94fa0')
export const MEWTWO_ORB = orb(5, '#b48cff', '#6a3fd1')

// A fireball flying right: a round head with a flickering tail behind it.
export const fireball = (r: number, tail: number, seed: number): Skin => {
  const w = tail + 2 * r + 1
  const h = 2 * r + 1
  let s = seed
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const frame = () =>
    pix(
      Array.from({ length: h }, (_, y) =>
        Array.from({ length: w }, (_, x) => {
          const hx = w - r - 1
          const d = Math.hypot(x - hx, y - r)
          if (d <= r * 0.5) return 'w'
          if (d <= r * 0.85) return 'y'
          if (d <= r + 0.3) return 'o'
          if (x >= hx) return '.'
          // The tail narrows and breaks up toward its end.
          const share = (hx - x) / tail
          if (Math.abs(y - r) > r * (1 - share) + 0.3 || rand() < share * 0.8) return '.'
          return share < 0.4 ? 'o' : 'r'
        }).join(''),
      ),
      { w: '#fff6c2', y: '#ffd23f', o: '#ff8a1f', r: '#e0391a' },
    )
  return { w, h, art: [frame(), frame()] }
}
export const FIRE = [fireball(2, 6, 11), fireball(3, 9, 23), fireball(4, 13, 37)]

export const PULSE = loop(2, 10)
export const TWINKLE = loop(4, 6)
export const FLICKER = loop(2, 4)

// ---- The stage a scene builds on ------------------------------------------

export class Stage {
  readonly actors: Actor[] = []
  constructor(
    readonly W: number,
    readonly rand: () => number,
  ) {}

  between(a: number, b: number) {
    return a + this.rand() * (b - a)
  }

  add(s: Skin, x: number, alt = 0) {
    const a = new Actor(s, x, alt)
    this.actors.push(a)
    return a
  }

  // A Pokémon just off the edge on `side` (-1 left, 1 right), or at `x`.
  mon(name: string, side: Face | { x: number }, alt = 0, look: Skin = skin(name)): Mon {
    const s = SP[name]!
    const x = typeof side === 'object' ? side.x : side === -1 ? -s.w - 2 : this.W + 2
    return Object.assign(this.add(look, x, alt), { mon: name, head: s.h - s.top, body: s.body })
  }

  // A Pokémon drawn `k` times its sprite's size (its head height and body
  // width scaled to match), optionally on a skin of its own of that size.
  big(name: string, k: number, side: Face | { x: number }, alt = 0, look?: Skin): Mon {
    const s = SP[name]!
    const sk = look ?? scaled(skin(name), k)
    const x = typeof side === 'object' ? side.x : side === -1 ? -sk.w - 2 : this.W + 2
    return Object.assign(this.add(sk, x, alt), { mon: name, head: (s.h - s.top) * k, body: s.body * k })
  }

  // Everyone waits for whoever is furthest along; the time they meet at.
  sync(...as: Actor[]) {
    const t = Math.max(...as.map(a => a.at))
    for (const a of as) a.waitUntil(t)
    return t
  }

  // A prop above `m`'s head from `at` for `secs`, rising `rise` px as it plays.
  pop(s: Skin, m: Mon, at: number, secs: number, a: Anim, rise = 0, dx = 0) {
    const p = this.add(s, m.cx + dx - s.w / 2, m.alt + m.head + 1)
    p.waitUntil(at)
    p.glide(p.x, p.alt + rise, secs, a)
    p.hide()
    return p
  }

  // A burst centred at (`cx`, `alt` up from the ground) at `at`.
  spark(cx: number, alt: number, at: number, big = false) {
    const s = big ? BIG_SPARK : SPARK
    const p = this.add(s, cx - s.w / 2, Math.max(0, alt - s.h / 2))
    p.waitUntil(at)
    p.hold({ seq: [0, 1], ticks: [big ? 9 : 6] }, big ? 0.5 : 0.24)
    p.hide()
  }

  // A projectile from `from`'s front to centre x `toCx` at `speed`, leaving at
  // `at`; resolves when it lands. It flies at mouth height unless `toAlt` says.
  shoot(s: Skin, from: Mon, toCx: number, at: number, speed: number, toAlt?: number) {
    const alt = from.alt + from.head * 0.55 - s.h / 2
    const startCx = from.cx + from.face * (from.body + 2)
    const p = this.add(s, startCx - s.w / 2, Math.max(0, alt))
    p.turnTo(from.face)
    p.waitUntil(at)
    p.glide(toCx - s.w / 2, Math.max(0, toAlt ?? alt), Math.abs(toCx - startCx) / speed, FLICKER)
    p.hide()
    return p.at
  }

  done(): Episode {
    return { total: Math.max(...this.actors.map(a => a.at)) + 0.4, actors: this.actors }
  }
}

export const A = (m: Mon, name: string) => anim(m.mon, name)
// Where `m`'s mouth is on its sprite frame `f`, from the sprite's recorded
// mouths (or, without one, a guess at the front of its head).
export const mouthOf = (m: Mon, f?: number) => {
  const s = SP[m.mon]!
  const p = f === undefined ? undefined : s.mouths?.[f]
  if (!p) return { x: m.cx + m.face * m.body * 0.85, alt: m.alt + m.head * 0.72 }
  const k = m.skin.w / s.w
  return { x: m.cx + m.face * ((p[0] + 0.5) * k - m.skin.w / 2), alt: m.alt + m.skin.h - (p[1] + 0.5) * k }
}
// The last frame of `m`'s `name` animation: the pose it holds after.
export const lastOf = (m: Mon, name: string) => {
  const q = anim(m.mon, name).seq
  return q[q.length - 1]!
}
// Walks (or floats) so its centre is at `cx`.
export const goC = (m: Mon, cx: number, speed: number, a: Anim, cycle = 1, bob = 0, face?: Face) =>
  m.moveTo(cx - m.w / 2, speed, a, cycle, bob, face)
// Off the edge on `side` at `speed`, then gone.
export const leave = (m: Mon, W: number, side: Face, speed: number, a: Anim, cycle = 1, bob = 0) => {
  m.moveTo(side === 1 ? W + 4 : -m.w - 4, speed, a, cycle, bob)
  m.hide()
}
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))


// Where `a`'s centre is at time `t`, from its recorded moves.
export const cxAt = (a: Actor, t: number) => {
  const m = a.moves
  let i = 0
  while (i + 1 < m.length && m[i + 1]!.t <= t) i++
  const p = m[i]!
  const q = m[i + 1]
  const x = !q || q.t <= p.t ? p.v[0] : p.v[0] + ((q.v[0] - p.v[0]) * (t - p.t)) / (q.t - p.t)
  return x + a.w / 2
}

// Bits of `bit` flung out from (cx, alt) at `at`, arcing up and down to the ground.
export const debris = (st: Stage, bit: Skin, cx: number, alt: number, at: number, n = 5, reach = 26) => {
  for (let i = 0; i < n; i++) {
    const p = st.add(bit, cx, alt)
    p.waitUntil(at)
    const dx = st.between(-reach, reach)
    p.glide(cx + dx * 0.6, Math.min(STAGE_H - 2, alt + st.between(3, 10)), 0.2)
    p.glide(cx + dx, 0, st.between(0.3, 0.5))
    p.hold(still, 0.4)
    p.hide()
  }
}

// The evolution glow: white silhouettes of the old form (`was`, frame `wf`)
// and the new (`will`, frame `nf`), each standing where that form stands,
// swap faster and faster from `t0` for about `secs`; then the new one shows,
// still white, for a moment. Resolves when the new form itself appears.
export const morph = (was: Actor, will: Actor, t0: number, wf: number, nf: number, secs = 2.4) => {
  let t = t0
  let d = 0.3
  was.showAt(t, wf)
  while (t < t0 + secs) {
    t += d
    was.showAt(t, -1)
    will.showAt(t, nf)
    t += d
    will.showAt(t, -1)
    was.showAt(t, wf)
    d = Math.max(0.04, d * 0.78)
  }
  was.showAt(t, -1)
  will.showAt(t, nf)
  will.showAt(t + 0.25, -1)
  was.waitUntil(t)
  will.waitUntil(t + 0.25)
  return t + 0.25
}
