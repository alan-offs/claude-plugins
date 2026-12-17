// Scene 11: the sleeping Snorlax. On a sunny country road at a forest's edge,
// Snorlax lies asleep across the way, snoring. Bulbasaur can't get past: a
// nudge does nothing, and a big snore blows it back. It calls for help, and
// grass and flying Pokémon drift in on the breeze (Hoppip, Skiploom and
// Jumpluff, Butterfree, Pidgeot). Bulbasaur's Vine Whip binds Snorlax and
// hands the vine ends up; everyone flaps (Pidgeot's Gust, Jumpluff's cotton
// spores, Butterfree's glittering scales) and Snorlax rises a little... then
// the vines snap, it thuds down still asleep, and the flyers tumble. Tropius
// joins, the vines go round again, and this time they lift it and carry it
// off the strip, snoring all the way. Bulbasaur cheers on the clear road and
// goes on its way.
import { SP, STAGE_H, pix, rng, type Actor, type Anim, type Episode, type Face, type Skin } from './actor'
import { PETAL, PUFF_OUT, cloud, fading, flower, grass, hills, loop, outlined, puff, scaled, seq, sky, still, twinkle } from './fx'
import { A, BANG, HEART, PULSE, Stage, cxAt, debris, goC, type Mon } from './kit'

const KS = 1.8 // Snorlax, giant
const KB = 1.2 // Bulbasaur
const LIFT = 7 // how high they carry Snorlax: every flyer's top stays inside the strip
const FLAP = 2.6 // how much faster wings beat while hauling

// Where each flyer holds its vine: `dx` from Snorlax's centre, `ra` up from
// the ground Snorlax lies on (so the group can rise as one); `from`, the side
// it drifts in from.
type Slot = { name: string; k: number; dx: number; ra: number; from: Face }
const SLOTS: Slot[] = [
  { name: 'hoppip', k: 1, dx: 88, ra: 12, from: 1 },
  { name: 'skiploom', k: 1, dx: -88, ra: 15, from: -1 },
  { name: 'jumpluff', k: 1, dx: -35, ra: 13, from: -1 },
  { name: 'butterfree', k: 1, dx: 35, ra: 13, from: 1 },
  { name: 'pidgeot', k: 1, dx: 62, ra: 8, from: 1 },
  { name: 'tropius', k: 0.85, dx: -60, ra: 3, from: -1 },
]
// Where the vines grip Snorlax: on the two bands round its belly.
const GRIP = { dx: 13, alt: 15 }
// A flyer's hands (or feet): low on its body.
const hand = (s: Slot) => s.ra + SP[s.name]!.h * s.k * 0.3

// ---- Props -------------------------------------------------------------------

const Z = fading(outlined(['XXX', '..X', '.X.', 'X..', 'XXX'], '#e6f4ff', '#3a6a9a'), 3)
const BIG_Z = scaled(Z, 2)
const Z_RISE = seq([0, 0, 1, 2, 3], 16)
const QUESTION = outlined(['XXX', '..X', '.XX', '...', '.X.'], '#ffffff', '#3a3a3a')
const SWEAT: Skin = { w: 3, h: 4, art: [pix(['.b.', 'bbb', 'bwb', '.b.'], { b: '#7fc8ff', w: '#ffffff' })] }
const DUST = puff(5, '#c8b48a', 5)
const BIG_DUST = puff(8, '#b9a37a', 9)
const SPORE: Skin = { w: 2, h: 2, art: [pix(['wc', 'cw'], { w: '#fffdf0', c: '#f3e6b8' }), pix(['w.', '.w'], { w: '#fffdf0' })] }
const SCALE_DUST = twinkle('#fff3a0')
const LEAF: Skin = { w: 3, h: 2, art: [pix(['gg.', '.gG'], { g: '#6fcf4a', G: '#2f8f3a' }), pix(['.gG', 'gg.'], { g: '#6fcf4a', G: '#2f8f3a' })] }
const VINE_BIT: Skin = { w: 3, h: 1, art: [pix(['gGg'], { g: '#66bb6a', G: '#2e7d32' })] }

// Wind: streaks blowing right (flip the actor for left), drifting each frame.
const WIND: Skin = (() => {
  const line = (x: number, y: number, l: number) => `<path d="M${x} ${y}.5h${l}" stroke="#ffffff" stroke-opacity=".85"/>`
  return {
    w: 34,
    h: 12,
    art: [0, 1, 2].map(f => line(2 + f * 4, 1, 12) + line(f * 5, 5, 18) + line(6 + f * 4, 9, 10) + line(20 + f * 3, 3, 6) + `<path d="M${24 + f * 3} 7.5h5" stroke="#d8f0ff"/>`),
  }
})()
// Pidgeot's Gust: a little whirlwind curling down, turning as it goes.
const GUST: Skin = {
  w: 12,
  h: 12,
  art: [0, 1, 2].map(
    f =>
      `<g stroke="#ffffff" stroke-opacity=".85" fill="none" transform="rotate(${f * 120} 6 6)">` +
      '<path d="M2 6a4 4 0 0 1 8 0"/><path d="M4 6a2 2 0 0 0 4 0"/><path d="M1 9q3 2 6 1"/></g>',
  ),
}
// A butterfly in the breeze, wings open and shut.
const butterfly = (color: string): Skin => ({
  w: 3,
  h: 3,
  art: [pix(['p.p', '.k.', 'p.p'], { p: color, k: '#4a3a2a' }), pix(['...', 'pkp', '...'], { p: color, k: '#4a3a2a' })],
})
const BUTTERFLIES = ['#ffe14d', '#ffffff', '#ffb0d8'].map(butterfly)

// The noon sun, high in a corner, with a soft glow; fading in over four frames.
const SUN: Skin = {
  w: 22,
  h: 22,
  art: [1, 2, 3, 4].map(
    k => `<g opacity="${(k / 4).toFixed(2)}"><circle cx="11" cy="11" r="10" fill="#fff3b0" fill-opacity=".25"/><circle cx="11" cy="11" r="5.5" fill="#ffe680"/></g>`,
  ),
}

// The forest's edge: a dense wood on one side thinning to lone trees, each a
// trunk under round layered crowns; fading in over four frames.
const trees = (w: number, seed: number, woodsLeft: boolean): Skin => {
  const rand = rng(seed)
  // One path per colour per layer: trunks, then three crown tones.
  const layers = [0, 1].map(() => ['', '', '', ''])
  const disc = (cx: number, cy: number, r: number) => {
    const R = Math.max(1, Math.round(r))
    return `M${Math.round(cx) - R} ${Math.round(cy)}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0`
  }
  // The wood is dense for at most 420px, however wide the strip.
  const dense = Math.min(0.3, 420 / w)
  const edge = Math.min(0.55, dense + 300 / w)
  for (let x = -6; x < w + 6; ) {
    const share = woodsLeft ? x / w : 1 - x / w
    const h = 12 + rand() * 13 - share * 4
    const r = 4 + rand() * 3
    const top = STAGE_H - 3 - h
    const L = layers[rand() < 0.5 ? 0 : 1]!
    L[0] += `M${(x - 1).toFixed(0)} ${(top + r).toFixed(0)}h2v${(h - r).toFixed(0)}h-2z`
    L[1] += disc(x, top + r, r)
    L[2] += disc(x - r * 0.4, top + r * 1.6, r * 0.8)
    L[3] += disc(x + r * 0.35, top + r * 0.7, r * 0.45)
    // Close together in the wood, far apart beyond it.
    x += share < dense ? 5 + rand() * 6 : share < edge ? 12 + rand() * 18 : 40 + rand() * 70
  }
  const FILL = ['#6b4a2e', '#2f7a3a', '#3d8f45', '#5fae55']
  const draw = (L: string[]) => L.map((d, i) => `<path d="${d}" fill="${FILL[i]}"/>`).join('')
  const body = `<g opacity=".55">${draw(layers[0]!)}</g><g opacity=".8">${draw(layers[1]!)}</g>`
  return { w, h: STAGE_H, art: [1, 2, 3, 4].map(k => `<g opacity="${(k / 4).toFixed(2)}">${body}</g>`) }
}

// A dirt road along the bottom, with a rutted edge and pebbles.
const road = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  let pebbles = ''
  for (let x = 3; x < w; x += 7 + rand() * 20) pebbles += `M${x.toFixed(0)} ${rand() < 0.5 ? 2 : 3}.5h${rand() < 0.3 ? 2 : 1}`
  const body =
    `<rect y="1" width="${w}" height="3" fill="#c9a36b" fill-opacity=".8"/>` +
    `<path d="M0 .5H${w}" stroke="#9c7a4a" stroke-opacity=".7"/><path d="${pebbles}" stroke="#8a6a40"/>`
  return { w, h: 4, art: [1, 2, 3, 4].map(k => `<g opacity="${(k / 4).toFixed(2)}">${body}</g>`) }
}

// Vines round Snorlax's belly (`w` × `h`, the size it is drawn): one band
// (frame 0), both (1), torn (2).
const bind = (w: number, h: number): Skin => {
  const cx = w / 2
  const rx = w * 0.47
  const band = (x: number, torn = false) => {
    const top = h - h * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)) + 1
    const mid = (h + top) / 2
    const d = torn ? `M${x} ${h}Q${x + 1.5} ${mid + 4} ${x + 1} ${mid + 3}` : `M${x} ${h}Q${x + 2.5} ${mid} ${x} ${top}`
    const leaf = torn ? '' : `<path d="M${x + 1} ${mid.toFixed(1)}h2" stroke="#8fe06a"/>`
    return `<path d="${d}" stroke="#2e7d32" stroke-width="2.5" fill="none"/><path d="${d}" stroke="#7ccf5a" stroke-width=".8" fill="none"/>${leaf}`
  }
  const a = cx - GRIP.dx
  const b = cx + GRIP.dx
  return { w, h, art: [band(a), band(a) + band(b), band(a, true) + band(b, true)] }
}

// The vines from Snorlax's bands up to each flyer in `slots`, drawn once for
// the group's fixed arrangement: half grown (frame 0), taut (1), snapped (2).
// Coordinates run from Snorlax's centre (`-minX` across) and the ground it lies on.
const rig = (slots: Slot[]) => {
  const minX = Math.min(...slots.map(s => s.dx)) - 6
  const maxX = Math.max(...slots.map(s => s.dx)) + 6
  const X = (dx: number) => (dx - minX).toFixed(1)
  const Y = (alt: number) => (STAGE_H - alt).toFixed(1)
  const vine = (d: string) =>
    `<path d="${d}" stroke="#2e7d32" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#8fe06a" stroke-width=".6" fill="none"/>`
  const lines = (g: number, snapped: boolean) =>
    slots
      .map(s => {
        const x0 = Math.sign(s.dx) * GRIP.dx
        const a0 = GRIP.alt
        const x1 = s.dx
        const a1 = hand(s)
        if (snapped) {
          // A stub hanging from the band and a loose end dangling from the flyer.
          return vine(`M${X(x0)} ${Y(a0)}q${(x1 - x0) * 0.12} -2 ${(x1 - x0) * 0.18} 5`) + vine(`M${X(x1)} ${Y(a1)}q${(x0 - x1) * 0.1} 2 ${(x0 - x1) * 0.12} 8`)
        }
        // Grown a share `g` of the way, sagging a little.
        const mx = x0 + (x1 - x0) * g
        const ma = a0 + (a1 - a0) * g
        const cx = x0 + (x1 - x0) * g * 0.5
        const ca = a0 + (a1 - a0) * g * 0.5 - 2 * g
        return vine(`M${X(x0)} ${Y(a0)}Q${X(cx)} ${Y(ca)} ${X(mx)} ${Y(ma)}`)
      })
      .join('')
  return { skin: { w: Math.ceil(maxX - minX), h: STAGE_H, art: [lines(0.5, false), lines(1, false), lines(1, true)] } as Skin, minX }
}

// Vine Whip: vines from (x0, a0) arcing up and over to each target, growing
// out over frames 0-2 (2 at full reach). Placed with its left edge at `minX`.
const whip = (x0: number, a0: number, to: [number, number][]) => {
  const minX = Math.min(x0, ...to.map(t => t[0])) - 2
  const maxX = Math.max(x0, ...to.map(t => t[0])) + 2
  const Y = (alt: number) => (STAGE_H - alt).toFixed(1)
  const art = [0.35, 0.7, 1].map(g =>
    to
      .map(([x1, a1], i) => {
        // The first share `g` of a quadratic arc peaking above both ends.
        const cx = (x0 + x1) / 2
        const ca = Math.max(a0, a1) + 8 + i * 3
        const qx = x0 + (cx - x0) * g
        const qa = a0 + (ca - a0) * g
        const ex = (1 - g) ** 2 * x0 + 2 * (1 - g) * g * cx + g * g * x1
        const ea = (1 - g) ** 2 * a0 + 2 * (1 - g) * g * ca + g * g * a1
        const d = `M${(x0 - minX).toFixed(1)} ${Y(a0)}Q${(qx - minX).toFixed(1)} ${Y(qa)} ${(ex - minX).toFixed(1)} ${Y(ea)}`
        return `<path d="${d}" stroke="#2e7d32" stroke-width="2" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#8fe06a" stroke-width=".7" fill="none"/>`
      })
      .join(''),
  )
  return { skin: { w: Math.ceil(maxX - minX), h: STAGE_H, art } as Skin, minX }
}

// How high an actor's feet are at time `t`, from its recorded moves.
const altAt = (a: Actor, t: number) => {
  const m = a.moves
  let i = 0
  while (i + 1 < m.length && m[i + 1]!.t <= t) i++
  const p = m[i]!
  const q = m[i + 1]
  return -(!q || q.t <= p.t ? p.v[1] : p.v[1] + ((q.v[1] - p.v[1]) * (t - p.t)) / (q.t - p.t))
}

// A backdrop piece that fades in (frames 0-3) from `from`, holds, and fades out by `to`.
const backdrop = (a: Actor, from: number, to: number) => {
  a.waitUntil(from)
  a.once(seq([0, 1, 2, 3], 12))
  a.hold(seq([3], 60), Math.max(0, to - 0.6 - a.at))
  a.once(seq([2, 1, 0], 8))
  a.hide()
}

export const snorlaxLift = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const sx = W / 2
  const seed = Math.floor(rand() * 1e6)

  // ---- The setting, behind everyone ----------------------------------------
  const woodsLeft = rand() < 0.5
  const skyA = st.add(sky(W, '#5fb8ff', '#d6f1ff', 0.3), 0)
  const sunA = st.add(SUN, woodsLeft ? W - 40 : 18, STAGE_H - 24)
  const clouds = [0.1, 0.3, 0.74].map(f =>
    st.add(fading(cloud(Math.round(st.between(22, 36)), '#ffffff', 0.7), 3), W * f, st.between(STAGE_H - 16, STAGE_H - 10)),
  )
  const hillsA = st.add(hills(W, seed, '#5fae4a', '#7cc3a0'), 0)
  const woods = st.add(trees(W, seed + 1, woodsLeft), 0)
  const roadA = st.add(road(W, seed + 2), 0)
  const lawn = st.add(grass(W, seed + 3), 0, 0)
  const FLOWERS = ['#ff7eb3', '#ffe14d', '#ffffff', '#c58bff'].map(flower)
  const blooms = Array.from({ length: Math.round(W / 70) }, (_, i) => {
    // Along the verge, clear of where Snorlax lies.
    let x = st.between(6, W - 10)
    if (Math.abs(x - sx) < 40) x += x < sx ? -40 : 40
    return st.add(FLOWERS[i % FLOWERS.length]!, x, 0)
  })

  // ---- The cast, in the order they're drawn --------------------------------
  const snW = Math.round(SP.snorlax!.w * KS)
  const SN = st.big('snorlax', KS, { x: sx - snW / 2 })
  // The sprite lies head to the right: turned, so it snores at Bulbasaur.
  SN.turnTo(-1)
  // Which way its head lies at `t` (it rolls over once, being carried).
  const headAt = (t: number) => SN.faces.filter(f => f.t <= t).pop()!.v
  const bindA = st.add(bind(SN.w, SN.skin.h), SN.x, 0)
  const first = SLOTS.filter(s => s.name !== 'tropius')
  const rig1 = rig(first)
  const rig2 = rig(SLOTS)
  const rigA1 = st.add(rig1.skin, sx + rig1.minX, 0)
  const rigA2 = st.add(rig2.skin, sx + rig2.minX, 0)
  const B = st.big('bulbasaur', KB, -1)
  const flyers = new Map<string, Mon>()
  for (const s of SLOTS) flyers.set(s.name, s.k === 1 ? st.mon(s.name, s.from, s.ra + 5) : st.big(s.name, s.k, s.from, s.ra + 5))
  const all = [...flyers.values()]
  const fly = (s: Slot) => flyers.get(s.name)!
  // Wings beat on every other frame of each flutter: with fewer frames on
  // show at once, each stretch of the strip stays within its size.
  const flap = (m: Mon): Anim => {
    const a = A(m, 'walk')
    if (a.seq.length <= 4) return a
    const keep = a.seq.map((_, i) => i).filter(i => i % 2 === 0)
    return { seq: keep.map(i => a.seq[i]!), ticks: keep.map(i => a.ticks[i % a.ticks.length]! * 2) }
  }
  const idleB = A(B, 'idle')
  const standB: Anim = { seq: [idleB.seq[0]!], ticks: [60] }

  // ---- Small effects -------------------------------------------------------

  // A Z floating up off Snorlax's face at `t`; a big one for a big snore.
  const snore = (t: number, big = false) => {
    const s = big ? BIG_Z : Z
    const x = cxAt(SN, t) + headAt(t) * SN.w * 0.3
    if (x < -10 || x > W + 10) return
    const p = st.add(s, x - s.w / 2, altAt(SN, t) + SN.skin.h - 8)
    p.waitUntil(t)
    p.glide(p.x + st.between(2, 6), Math.min(STAGE_H - s.h, p.alt + (big ? 14 : 12)), big ? 1.6 : 1.4, big ? seq([0, 0, 1, 2, 3], 20) : Z_RISE)
    p.hide()
  }
  // A drop of sweat beside `m`'s head from `t`, sliding down.
  const sweat = (m: Mon, t: number) => {
    const p = st.add(SWEAT, cxAt(m, t) - m.face * m.body * 0.6 - 1, Math.min(STAGE_H - 4, altAt(m, t) + m.head - 4))
    p.waitUntil(t)
    p.glide(p.x, p.alt - 3, 0.5, still)
    p.hide()
  }
  const puffAt = (s: Skin, cx: number, t: number, drift: number) => {
    const p = st.add(s, cx - s.w / 2, 0)
    p.waitUntil(t)
    p.glide(p.x + drift, 3, 0.7, PUFF_OUT)
    p.hide()
  }
  // Each flyer's own effort while it hauls from `t0` to `t1`, following it.
  const effort = (s: Slot, t0: number, t1: number, sparse = 1) => {
    const m = fly(s)
    const at = (t: number) => ({ x: cxAt(m, t), alt: altAt(m, t) })
    const shed = (sk: Skin, every: number, place: (x: number, alt: number) => [number, number], fall: () => [number, number, number], a: Anim) => {
      for (let t = t0; t < t1; t += every * sparse) {
        const { x, alt } = at(t)
        const [px, pa] = place(x, alt)
        const [dx, da, secs] = fall()
        const p = st.add(sk, px - sk.w / 2, Math.max(0, pa))
        p.waitUntil(t)
        p.glide(p.x + dx, Math.max(0, p.alt + da), secs, a)
        p.hide()
      }
    }
    if (s.name === 'pidgeot') shed(GUST, 0.35, (x, alt) => [x + st.between(-6, 6), alt - 6], () => [st.between(-8, 8), -10, 0.6], loop(3, 4))
    else if (s.name === 'jumpluff')
      shed(SPORE, 0.18, (x, alt) => [x + st.between(-6, 6), alt + st.between(10, 22)], () => [st.between(-14, 14), -st.between(4, 12), st.between(0.8, 1.3)], loop(2, 8))
    else if (s.name === 'butterfree')
      shed(SCALE_DUST, 0.22, (x, alt) => [x + st.between(-10, 10), alt + st.between(6, 20)], () => [st.between(-3, 3), -9, 0.7], loop(2, 5))
    else if (s.name === 'tropius')
      shed(LEAF, 0.3, (x, alt) => [x + st.between(-12, 12), alt + st.between(10, 22)], () => [st.between(-10, 10), -30, st.between(1, 1.5)], loop(2, 8))
    // The little ones just strain: a drop of sweat.
    else sweat(m, t0 + st.between(0.2, 0.8))
  }
  // Everyone in `members` moves as one: by `dx`, `dalt` over `secs`, the flyers flapping hard.
  const together = (members: Actor[], dx: number, dalt: number, secs: number) => {
    st.sync(...members)
    for (const a of members) {
      const isFlyer = all.includes(a as Mon)
      a.glide(a.x + dx, a.alt + dalt, secs, isFlyer ? flap(a as Mon) : undefined, FLAP)
    }
    return members[0]!.at
  }
  // A flyer bobbing gently in place until `until`.
  const hover = (m: Mon, until: number) => {
    const base = m.alt
    for (let up = true; m.at < until - 0.45; up = !up) m.glide(m.x, base + (up ? 1 : 0), 0.4, flap(m))
    if (m.at < until) m.glide(m.x, base, until - m.at, flap(m))
  }
  // A flyer drifting in from its side to its slot.
  const arrive = (s: Slot, at: number) => {
    const m = fly(s)
    m.waitUntil(at)
    // Faster across a wide strip, so no one takes all day; Pidgeot swoops.
    const speed = Math.min(95, Math.max(42, Math.abs(sx + s.dx - m.cx) / 4)) * (s.name === 'pidgeot' ? 1.5 : 1)
    goC(m, sx + s.dx, speed, flap(m), 1, 2)
    m.glide(m.x, s.ra, 0.35, flap(m))
    m.turnTo(s.dx < 0 ? 1 : -1)
    return m
  }
  // Vine Whip from Bulbasaur's bulb round Snorlax; the bands appear.
  const vineWhip = () => {
    B.once(A(B, 'charge'))
    const t = B.at
    const w = whip(B.cx - 2, B.head * 0.8, [[sx - GRIP.dx - 2, 8], [sx - GRIP.dx + 1, 22], [sx + GRIP.dx, 14]])
    const v = st.add(w.skin, w.minX, 0)
    v.waitUntil(t)
    v.once(seq([0, 1, 2], 5))
    v.hold(seq([2], 60), 0.5)
    v.once(seq([1, 0], 4))
    v.hide()
    B.hold(A(B, 'shoot'), v.at - t)
    bindA.showAt(t + 0.35, 0)
    bindA.showAt(t + 0.6, 1)
    st.spark(sx - GRIP.dx, 16, t + 0.3)
    return v.at
  }

  // ---- The story -------------------------------------------------------------

  // Snorlax asleep across the road.
  const t0 = 0.8
  SN.waitUntil(t0)

  // Bulbasaur walks up, puzzled; nudges it twice; nothing.
  goC(B, sx - SN.body - B.body + 2, Math.max(34, sx / 6), A(B, 'walk'))
  B.hold(idleB, 0.5)
  st.pop(QUESTION, B, B.at, 1.1, still, 3)
  B.hold(idleB, 1.1)
  for (let i = 0; i < 2; i++) {
    B.once(A(B, 'attack'))
    B.hold(idleB, 0.6)
  }
  B.turnTo(-1)
  B.hold(idleB, 0.3)
  B.turnTo(1)
  B.hold(idleB, 0.4)
  // A great snore blows it back down the road.
  const tSnore = B.at
  snore(tSnore, true)
  for (let i = 0; i < 3; i++) {
    const p = st.add(WIND, sx - SN.w * 0.3 - WIND.w, st.between(6, 16))
    p.turnTo(-1)
    p.waitUntil(tSnore + 0.1 + i * 0.15)
    p.glide(p.x - 30, p.alt + st.between(-2, 2), 0.5, loop(3, 4))
    p.hide()
  }
  B.hold(standB, 0.15)
  B.moveTo(B.x - Math.min(30, B.x - 4), 120, standB, 1, 0, 1)
  puffAt(DUST, B.cx + 6, B.at - 0.15, 4)
  B.hop(standB, 2, 0.2)
  sweat(B, B.at)
  B.hold(idleB, 0.9)

  // An idea: it calls for help.
  st.pop(BANG, B, B.at, 0.8, still, 2)
  B.hold(idleB, 0.5)
  B.once(A(B, 'charge'))
  B.hold(idleB, 0.3)
  const tCall = B.at

  // Help drifts in on the breeze, one by one, petals blowing past.
  let tArrive = tCall
  first.forEach((s, i) => (tArrive = Math.max(tArrive, arrive(s, tCall + 0.3 + i * 1.3).at)))
  for (let t = tCall; t < tArrive; t += st.between(0.4, 0.9)) {
    const p = st.add(PETAL, -4, st.between(14, 40))
    p.waitUntil(t)
    p.glide(W + 4, Math.max(0, p.alt - st.between(6, 20)), W / st.between(60, 90), loop(2, 8))
    p.hide()
  }
  // Bulbasaur steps back out from under them.
  B.waitUntil(tCall + 1)
  B.moveTo(sx - 128 - B.w / 2, 30, A(B, 'walk'), 1, 0, 1)
  B.hold(idleB, Math.max(0.3, tArrive - B.at))
  for (const s of first) hover(fly(s), B.at)

  // Vine Whip round Snorlax; the ends are passed up to each flyer.
  const tBound = vineWhip()
  for (const s of first) hover(fly(s), tBound + 0.6)
  rigA1.showAt(tBound, 0)
  rigA1.showAt(tBound + 0.3, 1)

  // First try: all flap; Snorlax rises a little...
  const team1 = [SN, bindA, rigA1, ...first.map(fly)]
  const tPull = st.sync(...team1)
  together(team1, 0, 2, 0.8)
  together(team1, 0, 1, 0.5)
  together(team1, 0, -1, 0.4)
  together(team1, 0, 2, 0.6)
  const tSnap = together(team1, 0, 0, 0.5)
  for (const s of first) effort(s, tPull, tSnap)
  B.hold(idleB, tSnap - B.at)

  // ...and the vines snap: it thuds down, the flyers tumble, Snorlax sleeps on.
  rigA1.showAt(tSnap, 2)
  bindA.showAt(tSnap, 2)
  rigA1.showAt(tSnap + 0.35, -1)
  bindA.showAt(tSnap + 0.35, -1)
  for (const s of first) {
    const x = sx + Math.sign(s.dx) * GRIP.dx
    st.spark(x, GRIP.alt + 4, tSnap)
    debris(st, VINE_BIT, x, GRIP.alt + 4, tSnap, 2, 12)
  }
  for (const a of [SN, bindA]) {
    a.glide(a.x, 0, 0.14)
    a.glide(a.x, 3, 0.14)
    a.glide(a.x, 0, 0.14)
  }
  puffAt(BIG_DUST, sx - SN.w * 0.4, tSnap + 0.14, -6)
  puffAt(BIG_DUST, sx + SN.w * 0.4, tSnap + 0.14, 6)
  B.hop(idleB, 5, 0.35)
  for (const s of first) {
    const m = fly(s)
    const f = m.face
    for (const [d, secs] of [[-4, 0.22], [-7, 0.2], [-3, 0.3]] as const) {
      m.turnTo((m.face === 1 ? -1 : 1) as Face)
      m.glide(m.x, Math.max(1, s.ra + d), secs, flap(m), 3)
    }
    m.turnTo(f)
    m.glide(m.x, s.ra, 0.6, flap(m))
    sweat(m, m.at - 0.3)
  }
  const tThud = tSnap + 0.9
  snore(tThud, true)

  // Tropius glides in to help, leaves streaming; the vines go round again.
  B.hold(idleB, 0.8)
  B.hold(A(B, 'charge'), 0.6)
  const trop = SLOTS.find(s => s.name === 'tropius')!
  const T = arrive(trop, B.at - 0.2)
  for (let t = T.at - 1.5; t < T.at; t += 0.25) {
    const p = st.add(LEAF, cxAt(T, t) - 4, altAt(T, t) + 14)
    p.waitUntil(t)
    p.glide(p.x - 8, Math.max(0, p.alt - 10), 1, loop(2, 8))
    p.hide()
  }
  const tReady = Math.max(T.at, ...first.map(s => fly(s).at))
  B.hold(idleB, Math.max(0.2, tReady - B.at))
  st.pop(BANG, B, B.at, 0.6, still, 2)
  B.hold(idleB, 0.6)
  for (const s of SLOTS) hover(fly(s), B.at)
  const tBound2 = vineWhip()
  for (const s of SLOTS) hover(fly(s), tBound2 + 0.6)
  rigA2.showAt(tBound2, 0)
  rigA2.showAt(tBound2 + 0.3, 1)

  // Second try: they strain, wobble, heave... and up it goes.
  const team = [SN, bindA, rigA2, ...SLOTS.map(fly)]
  const tPull2 = st.sync(...team)
  together(team, 0, 2, 0.8)
  together(team, 0, -1, 0.4)
  together(team, 0, 2, 0.6)
  together(team, 0, 1, 0.4)
  const tUp = together(team, 0, LIFT - 4, 0.6)
  for (const s of SLOTS) effort(s, tPull2, tUp + 1)
  B.hold(idleB, tUp - B.at)
  for (let i = 0; i < 5; i++) {
    const p = st.add(SCALE_DUST, sx + st.between(-60, 60), st.between(8, 38))
    p.waitUntil(tUp + i * 0.12)
    p.hold(loop(2, 6), 0.5)
    p.hide()
  }
  together(team, 0, 0, 0.6)

  // Carried off down the road, bobbing; midway it rolls over in its sleep
  // and the whole crew dips.
  let i = 0
  let rolled = false
  while (SN.cx + rig2.minX < W + 6) {
    if (!rolled && SN.cx > W * 0.62) {
      rolled = true
      SN.turnTo(1)
      together(team, 10, -3, 0.35)
      const t = together(team, 12, 3, 0.6)
      for (const s of SLOTS.slice(0, 3)) sweat(fly(s), t - 0.4)
      continue
    }
    together(team, 22, i++ % 2 ? 1 : -1, 0.6)
  }
  const tGone = SN.at
  for (const s of SLOTS) effort(s, tUp + 1, tGone, 1.8)
  for (const a of team) if (a !== SN) a.hide()

  // The road is clear: Bulbasaur cheers, and goes on its way.
  B.hold(idleB, Math.max(1.2, tUp + 4 - B.at))
  goC(B, sx, 45, A(B, 'walk'))
  B.once(A(B, 'pose'))
  st.pop(HEART, B, B.at - 0.3, 1.2, PULSE, 5)
  B.once(A(B, 'pose'))
  B.hold(idleB, 0.6)
  // It follows the crew down the road, a little behind.
  B.moveTo(W + 4, 38, A(B, 'walk'))
  B.hide()

  // Snorlax breathes all along, its two sleeping frames in turn, and snores
  // a Z every so often (the big snores have their own).
  const sleep = A(SN, 'sleep')
  for (let t = t0, k = 0; t < tGone; t += sleep.ticks[k % 2]! / 60, k++) SN.showAt(t, sleep.seq[k % 2]!)
  SN.showAt(tGone, -1)
  for (let t = t0 + 0.6; t < tGone - 0.5; t += 1.5) if (Math.abs(t - tSnore) > 1 && Math.abs(t - tThud) > 1) snore(t)

  // Butterflies flit across the meadow the whole time.
  const end = Math.max(B.at, tGone)
  for (const [j, bf] of BUTTERFLIES.entries()) {
    const p = st.add(bf, st.between(10, W - 10), st.between(8, 30))
    p.waitUntil(1 + j * 2)
    while (p.at < end - 2) p.glide(Math.min(W - 4, Math.max(2, p.x + st.between(-30, 30))), st.between(6, 34), st.between(0.8, 1.4), loop(2, 6))
    p.hide()
  }

  // The backdrop comes and goes around it all; clouds drift with the breeze.
  for (const a of [skyA, sunA, hillsA, woods, roadA]) backdrop(a, 0, end + 0.3)
  lawn.waitUntil(0.2)
  lawn.hold(still, end)
  lawn.hide()
  for (const b of blooms) {
    b.waitUntil(st.between(0.2, 1.2))
    b.once(seq([0, 1, 2], 10))
    b.hold(seq([2], 60), Math.max(0, end - b.at))
    b.hide()
  }
  for (const c of clouds) {
    c.once(seq([3, 2, 1, 0], 10))
    c.glide(c.x + 24, c.alt, Math.max(1, end - 0.8 - c.at), still)
    c.once(seq([1, 2, 3], 8))
    c.hide()
  }
  return st.done()
}
