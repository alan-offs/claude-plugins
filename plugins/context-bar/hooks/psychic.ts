// Scene 5: Mew vs Mewtwo, under a night sky with psychic motes drifting up.
// Both glow with their auras. Mewtwo blinks in, Mew twirls in; a stare-down
// as their auras flare. Then the duel, each blow a different power: Shadow
// Ball and Aura Sphere (struck, dodged by teleport with afterimages, or
// stopped dead by a Barrier), Mewtwo hurling rocks it tears from the ground
// (Mew shatters them, or one gets through), Mew zipping behind Mewtwo for a
// point-blank blast, and once a beam struggle, Psybeam against Psystrike,
// the clash point shoved back and forth until it blows. The finale: both
// charge their greatest orbs, the collision whites out the stage, debris
// flies; when it clears, both are spent, and both vanish.
import { STAGE_H, skin, type Episode, type Face, type Skin } from './actor'
import { barrier, beam, energyOrb, glow, loop, rect, rock, scaled, seq, sky, still, tinted, twinkle, SHARD } from './fx'
import { A, BANG, BIG_SPARK, Stage, clamp, goC, type Mon } from './kit'

const SHADOW_BALL = energyOrb(5, '#5b1a8f', '#2a0a45', '#d6a3ff', 3, '#b48cff')
const AURA_SPHERE = energyOrb(5, '#7fd4ff', '#2b7bff', '#ffffff', 5)
const ORBS = [2, 4, 6, 8, 10]
const MEWTWO_BIG = ORBS.map((r, i) => energyOrb(r, '#8a4fe0', '#3a0f6b', '#e6c8ff', 20 + i, '#e6d4ff'))
const MEW_BIG = ORBS.map((r, i) => energyOrb(r, '#ff9ad5', '#d94fa0', '#ffe0f0', 30 + i))
const CLASH = energyOrb(4, '#ffffff', '#ffd1f0', '#ffffff', 9, '#ffffff')
const MOTE: Skin = { w: 2, h: 2, art: ['<rect width="2" height="2" fill="#d6a3ff"/>', '<rect width="1" height="1" fill="#ffb7e6"/>'] }
const STAR = twinkle('#e6e0ff')
const ROCKS = [1, 2, 3, 4].map(s => scaled(rock(s), 1.6))

// A ring of psychic force spreading out from its centre.
const psyRing = (color: string): Skin => {
  const c = 23.5
  return {
    w: 47,
    h: 47,
    art: [3, 6, 10, 14, 18, 22].map(
      (r, i) =>
        `<circle cx="${c}" cy="${c}" r="${r}" stroke="${color}" stroke-width="2" stroke-opacity="${(1 - i * 0.15).toFixed(2)}"/>` +
        `<circle cx="${c}" cy="${c}" r="${Math.max(1, r - 3)}" stroke="#ffffff" stroke-opacity="${(0.6 - i * 0.1).toFixed(2)}"/>`,
    ),
  }
}
const MEWTWO_RING = psyRing('#b48cff')
const MEW_RING = psyRing('#ff9ad5')
const BARRIER = barrier('#7fe0ff')

export const psychic = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const span = clamp(W * 0.4, 180, 340)

  // Night falls; stars come out.
  const night = st.add(sky(W, '#0b0620', '#3a1f6b', 0.3), 0)
  night.once(seq([0, 1, 2, 3], 15))
  const stars = Array.from({ length: Math.round(W / 75) }, () => st.add(STAR, st.between(4, W - 9), st.between(STAGE_H - 12, STAGE_H - 5)))

  const T = st.mon('mewtwo', { x: mid - span / 2 - 21 }, 0, glow('mewtwo', '#b48cff', 0.45))
  const M = st.mon('mew', { x: mid + span / 2 - 20 }, 7, glow('mew', '#ff9ad5', 0.45))
  M.turnTo(-1)
  const ORB = new Map<Mon, Skin>([[T, SHADOW_BALL], [M, AURA_SPHERE]])
  const RINGS = new Map<Mon, Skin>([[T, MEWTWO_RING], [M, MEW_RING]])
  const other = (m: Mon) => (m === T ? M : T)
  const toward = (m: Mon): Face => (m.cx < other(m).cx ? 1 : -1)
  const idle = (m: Mon) => A(m, 'idle')
  const front = (m: Mon) => m.cx + m.face * (m.body + 2)
  const chest = (m: Mon) => m.alt + m.head * 0.55
  const settle = () => {
    const t = Math.max(T.at, M.at)
    for (const m of [T, M]) if (m.at < t) m.hold(idle(m), t - m.at)
    return t
  }
  const face = () => {
    T.turnTo(toward(T))
    M.turnTo(toward(M))
  }

  // ---- Effects ------------------------------------------------------------

  const ring = (m: Mon | { cx: number; alt: number }, at: number, color?: Skin) => {
    const s = color ?? RINGS.get(m as Mon)!
    const cy = 'head' in m ? chest(m) : m.alt
    const r = st.add(s, m.cx - s.w / 2, clamp(cy - s.h / 2, 0, STAGE_H - s.h))
    r.waitUntil(at)
    r.once(seq([0, 1, 2, 3, 4, 5], 3))
    r.hide()
  }
  const flash = (at: number, op = 0.6, secs = 0.08, fill = '#ffffff') => {
    const f = st.add({ w: W, h: STAGE_H, art: [rect(W, STAGE_H, fill, op)] }, 0)
    f.waitUntil(at)
    f.hold(still, secs)
    f.hide()
  }
  // A shot from `m`'s hand to (toX, toAlt) centres; resolves to its arrival.
  const fire = (s: Skin, from: Mon, toX: number, toAlt: number, at: number, speed = 210) => {
    const x = front(from)
    const alt = chest(from)
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.turnTo(from.face)
    p.waitUntil(at)
    p.glide(toX - s.w / 2, toAlt - s.h / 2, Math.hypot(toX - x, toAlt - alt) / speed, loop(3, 3))
    p.hide()
    return p.at
  }
  // Bits of rock flung out from (cx, alt), arcing down to the ground.
  const debris = (cx: number, alt: number, at: number, n = 5) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(SHARD, cx, alt)
      p.waitUntil(at)
      const dx = st.between(-26, 26)
      p.glide(cx + dx * 0.6, Math.min(STAGE_H - 2, alt + st.between(3, 10)), 0.2)
      p.glide(cx + dx, 0, st.between(0.3, 0.5))
      p.hold(still, 0.4)
      p.hide()
    }
  }
  // Struck: a flash of its aura colour, a reel back, a moment to recover.
  const struck = (X: Mon, at: number, dir: Face, push = 12) => {
    X.hold(idle(X), Math.max(0, at - X.at))
    st.spark(X.cx - dir * X.body * 0.5, chest(X), at, true)
    const ov = st.add(tinted(skin(X.mon), '#ffffff', 0.85), X.x, X.alt)
    ov.turnTo(X.face)
    const hf = A(X, 'hurt').seq[0]!
    ov.showAt(at, hf)
    ov.showAt(at + 0.07, -1)
    ov.waitUntil(at + 0.1)
    X.hold(A(X, 'hurt'), 0.12)
    X.moveTo(clamp(X.x + dir * push, 4, W - X.w - 4), 90, A(X, 'hurt'), 1, 0, X.face)
    X.hold(idle(X), 0.35)
  }
  // Teleports to `toX` (left edge), leaving a trail of fading afterimages.
  const zip = (m: Mon, toX: number) => {
    const from = m.x
    const t = m.at
    m.blink(idle(m), 0.12, 'out')
    const img = tinted(skin(m.mon), m === T ? '#b48cff' : '#ff9ad5', 0.4)
    for (let i = 1; i <= 3; i++) {
      const a = st.add(img, from + ((toX - from) * i) / 4, m.alt)
      a.turnTo(m.face)
      a.showAt(t + 0.04 * i, idle(m).seq[0]!)
      a.showAt(t + 0.04 * i + 0.25, -1)
      a.waitUntil(t + 0.04 * i + 0.25)
    }
    m.teleport(clamp(toX, 4, W - m.w - 4))
    m.blink(idle(m), 0.12, 'in')
  }
  // Blows and teleports drift the fight; when it strays from the middle (or
  // either nears an edge), both teleport back to their marks.
  const recentre = (force = false) => {
    const c = (T.cx + M.cx) / 2
    const near = Math.min(T.cx, M.cx) < 50 || Math.max(T.cx, M.cx) > W - 50
    if (!force && !near && Math.abs(c - mid) < W * 0.12) return
    settle()
    const tSide = T.cx < M.cx ? -1 : 1
    zip(T, mid + (tSide * span) / 2 - T.w / 2)
    zip(M, mid - (tSide * span) / 2 - M.w / 2)
    face()
    settle()
  }
  const shieldUp = (X: Mon, from: number, struckAt: number) => {
    const b = st.add(BARRIER, X.cx + X.face * (X.body + 6) - BARRIER.w / 2, 2)
    b.waitUntil(from)
    b.hold(seq([0], 60), 0.08)
    b.hold(seq([1, 2], 6), Math.max(0, struckAt - b.at))
    b.hold(seq([3, 1, 3], 4), 0.3)
    b.blink(seq([1], 60), 0.2, 'out')
  }

  // ---- Moves ----------------------------------------------------------------

  // A single orb: it hits, the target teleports away, or a Barrier stops it.
  const orbShot = (S: Mon) => {
    const X = other(S)
    const dir = toward(S)
    settle()
    S.once(A(S, 'shoot'))
    const at = S.at - 0.1
    const roll = rand()
    const toX = X.cx - dir * X.body
    if (roll < 0.45) {
      const land = fire(ORB.get(S)!, S, toX, chest(X), at)
      struck(X, land, dir, 14)
    } else if (roll < 0.75) {
      const near = at + Math.abs(toX - front(S)) / 210
      fire(ORB.get(S)!, S, dir === 1 ? W + 12 : -12, chest(S), at)
      X.hold(idle(X), Math.max(0, near - 0.2 - X.at))
      const to = clamp(X.cx + st.between(-60, 60), 30, W - 30)
      zip(X, (Math.abs(to - S.cx) < 70 ? S.cx - dir * 90 : to) - X.w / 2)
      face()
    } else {
      const wall = X.cx - dir * (X.body + 6)
      const land = fire(ORB.get(S)!, S, wall, chest(X), at)
      X.hold(idle(X), Math.max(0, at - X.at))
      shieldUp(X, at + 0.05, land)
      st.spark(wall, chest(X), land, true)
      X.hold(idle(X), land - X.at + 0.3)
    }
    S.hold(idle(S), 0.4)
  }
  // Mewtwo tears rocks from the ground and hurls them; Mew shatters them, or one gets through.
  const rocks = () => {
    settle()
    const dir = toward(T)
    T.hold(A(T, 'charge'), 1.4)
    const t0 = T.at - 1.3
    const ps = ROCKS.slice(0, 3).map((s, i) => {
      const p = st.add(s, T.cx + dir * (T.body + 10 + i * 12) - s.w / 2, 0)
      p.waitUntil(t0 + i * 0.15)
      st.spark(p.cx, 2, p.at)
      p.glide(p.x, 26 + i * 5, 0.5, seq([1], 60))
      p.hold(seq([1], 60), 0.6 - i * 0.15)
      return p
    })
    T.once(A(T, 'shoot'))
    const shatter = rand() < 0.6
    let firstLand = Infinity
    ps.forEach((p, i) => {
      const go = T.at - 0.15 + i * 0.18
      p.waitUntil(go)
      const toX = shatter ? (p.cx + M.cx) / 2 + st.between(-10, 10) : M.cx - dir * M.body * 0.5
      const toAlt = shatter ? p.alt : chest(M) - 3
      p.glide(toX - p.w / 2, toAlt, Math.abs(toX - p.cx) / 190, seq([1], 60))
      p.hide()
      if (shatter) {
        st.spark(toX, toAlt + 3, p.at)
        debris(toX, toAlt + 3, p.at)
      }
      firstLand = Math.min(firstLand, p.at)
    })
    if (shatter) {
      M.hold(idle(M), Math.max(0, firstLand - 0.35 - M.at))
      M.once(A(M, 'shoot'))
      ring(M, M.at - 0.2)
    } else {
      struck(M, firstLand, dir, 16)
      debris(M.cx, chest(M), firstLand, 4)
    }
  }
  // Mew zips round behind Mewtwo and blasts it point-blank.
  const ambush = () => {
    settle()
    const dir = toward(M)
    const behind = T.cx + dir * (T.body + M.body + 6)
    M.hold(A(M, 'twirl'), 0.5)
    zip(M, clamp(behind, 20, W - 20) - M.w / 2)
    M.turnTo(T.cx < M.cx ? -1 : 1)
    T.hold(idle(T), Math.max(0, M.at - T.at))
    st.pop(BANG, T, M.at, 0.5, still)
    T.turnTo(M.cx < T.cx ? -1 : 1)
    M.once(A(M, 'shoot'))
    const at = M.at - 0.1
    ring(M, at)
    struck(T, at + 0.05, M.face, 18)
    // And darts back out to its side.
    M.hold(A(M, 'twirl'), 0.4)
    zip(M, clamp(T.cx - M.face * 150, 20, W - 20) - M.w / 2)
    face()
  }
  // Both fire beams; the clash point is shoved back and forth, then it blows.
  const struggle = () => {
    // Square up at beam range, in the middle.
    recentre(true)
    const side = T.cx < M.cx ? 1 : -1
    goC(T, mid - side * 80, 70, idle(T), 1, 0, side as Face)
    M.glide(mid + side * 80 - M.w / 2, 7, Math.abs(mid + side * 80 - M.cx) / 70 + 0.01, idle(M))
    face()
    const t0 = settle()
    for (const m of [T, M]) m.once(A(m, 'shoot'))
    const at = settle()
    // Whoever stands left fires the beam drawn from the left.
    const lm = T.cx < M.cx ? T : M
    const rm = other(lm)
    const x0 = front(lm)
    const x1 = front(rm)
    const G = Math.max(40, x1 - x0)
    const STEPS = 24
    const alt = (chest(T) + chest(M)) / 2 - 6.5
    const look = (m: Mon) => (m === T ? beam(G, STEPS, '#b48cff', '#6a3fd1') : beam(G, STEPS, '#ff9ad5', '#d94fa0'))
    const bT = st.add(look(lm), x0, alt)
    const bM = st.add(look(rm), x1 - G, alt)
    bM.turnTo(-1)
    const orb = st.add(CLASH, x0 + G / 2 - CLASH.w / 2, alt + 6.5 - CLASH.h / 2)
    const dur = 3.4
    let p = 0.5
    let v = 0
    for (let t = 0, i = 0; t < dur; t += 0.05, i++) {
      // A tug of war: pushes that build and swing.
      v += (rand() - 0.5) * 0.06 + (p > 0.75 ? -0.02 : p < 0.25 ? 0.02 : 0)
      v *= 0.92
      p = clamp(p + v, 0.15, 0.85)
      const kT = clamp(Math.round(p * STEPS), 1, STEPS)
      const kM = clamp(Math.round((1 - p) * STEPS), 1, STEPS)
      bT.showAt(at + t, (kT - 1) * 2 + (i % 2))
      bM.showAt(at + t, (kM - 1) * 2 + ((i + 1) % 2))
      orb.showAt(at + t, i % 3)
      orb.glide(x0 + G * p - CLASH.w / 2, orb.alt, 0.05)
      if (i % 10 === 5) st.spark(x0 + G * p, alt + 6.5 + st.between(-4, 4), at + t)
    }
    const boom = at + dur
    for (const b of [bT, bM, orb]) {
      b.waitUntil(boom)
      b.hide()
    }
    const bx = orb.cx
    flash(boom, 0.7)
    flash(boom + 0.16, 0.45)
    ring({ cx: bx, alt: alt + 6.5 }, boom, MEWTWO_RING)
    ring({ cx: bx, alt: alt + 6.5 }, boom + 0.15, MEW_RING)
    st.spark(bx, alt + 6.5, boom, true)
    debris(bx, alt + 6, boom, 6)
    for (const m of [T, M]) {
      m.hold(A(m, 'shoot'), boom - m.at)
      struck(m, boom + 0.05, toward(m) === 1 ? -1 : 1, 16)
    }
    void t0
  }

  // ---- The duel -------------------------------------------------------------

  // Mewtwo blinks in; Mew twirls in from the edge.
  T.waitUntil(0.8)
  T.blink(idle(T), 0.5, 'in')
  ring(T, T.at - 0.2)
  M.teleport(W + 4)
  M.waitUntil(0.6)
  M.showAt(0.6, idle(M).seq[0]!)
  goC(M, mid + span / 2, 60, A(M, 'twirl'), 1, 2, -1)
  M.turnTo(-1)
  settle()
  // The stare-down: auras flare.
  T.hold(A(T, 'pose'), 0.9)
  M.hold(A(M, 'twirl'), 0.9)
  const flare = settle()
  ring(T, flare)
  ring(M, flare + 0.1)
  flash(flare + 0.1, 0.15, 0.12, '#b48cff')
  for (const m of [T, M]) m.hold(A(m, m === T ? 'charge' : 'idle'), 0.8)

  const rounds = 5 + Math.floor(rand() * 2)
  const struggleAt = 2 + Math.floor(rand() * 2)
  for (let r = 0; r < rounds; r++) {
    settle()
    if (r === struggleAt) struggle()
    else {
      const roll = rand()
      if (roll < 0.45) orbShot(rand() < 0.55 ? T : M)
      else if (roll < 0.7) rocks()
      else ambush()
    }
    settle()
    face()
    recentre()
    for (const m of [T, M]) m.hold(idle(m), st.between(0.3, 0.6))
    // Mew darts about between blows.
    if (rand() < 0.5) {
      const to = clamp(M.cx + st.between(-60, 60), 24, W - 24)
      if (Math.abs(to - T.cx) > 90) M.glide(to - M.w / 2, 7, Math.abs(to - M.cx) / 80 + 0.01, idle(M))
      face()
    }
  }

  // ---- The finale: their greatest orbs, head on.
  recentre(true)
  face()
  for (const m of [T, M]) m.hold(A(m, m === T ? 'charge' : 'twirl'), 0.3)
  const charge = settle()
  const grow = (m: Mon, set: Skin[]) => {
    const cx = front(m) + m.face * 10
    let last = charge
    set.forEach((s, i) => {
      const o = st.add(s, cx - s.w / 2, clamp(chest(m) + 4 - s.h / 2, 0, STAGE_H - s.h))
      o.waitUntil(charge + i * 0.35)
      o.hold(loop(3, 3), 0.35)
      if (i < set.length - 1) o.hide()
      last = o.at
      if (i === set.length - 1) {
        const meet = (front(T) + front(M)) / 2
        o.glide(meet - s.w / 2, o.alt, Math.abs(meet - cx) / 150, loop(3, 3))
        o.hide()
        last = o.at
      }
    })
    return last
  }
  T.hold(A(T, 'charge'), ORBS.length * 0.35)
  M.hold(A(M, 'shoot'), ORBS.length * 0.35)
  const hit = Math.max(grow(T, MEWTWO_BIG), grow(M, MEW_BIG))
  const cx = (front(T) + front(M)) / 2
  for (let i = 0; i < 4; i++) flash(hit + i * 0.14, 0.85 - i * 0.18, 0.08)
  for (let i = 0; i < 3; i++) {
    ring({ cx, alt: STAGE_H / 2 }, hit + i * 0.2, i % 2 ? MEW_RING : MEWTWO_RING)
    st.spark(cx + st.between(-14, 14), st.between(10, 36), hit + i * 0.12, true)
  }
  debris(cx, 20, hit, 10)
  for (const m of [T, M]) {
    m.hold(A(m, 'shoot'), Math.max(0, hit - m.at))
    struck(m, hit + 0.1, toward(m) === 1 ? -1 : 1, 22)
  }
  // When it clears: spent, they look at each other; then both are gone.
  const after = settle()
  for (const m of [T, M]) m.hold(A(m, 'hurt'), 0.8)
  for (const m of [T, M]) m.hold(idle(m), 0.8)
  M.hold(A(M, 'twirl'), 0.6)
  T.hold(A(T, 'pose'), 0.6)
  settle()
  T.blink(idle(T), 0.45, 'out')
  ring(T, T.at - 0.3)
  M.hold(idle(M), 0.3)
  M.blink(idle(M), 0.45, 'out')
  ring(M, M.at - 0.3)
  void after

  // The night lifts; stars twinkle and psychic motes drift up throughout.
  const end = Math.max(T.at, M.at) + 0.3
  night.waitUntil(end - 0.6)
  night.once(seq([2, 1, 0], 10))
  night.hide()
  for (const s of stars) {
    s.waitUntil(st.between(0.4, 1.5))
    while (s.at < end - 0.8) s.hold(seq(rand() < 0.5 ? [0] : [1], 60), st.between(0.4, 1.4))
    s.hide()
  }
  for (let t = 1; t < end - 2.5; t += st.between(0.5, 1.2)) {
    const p = st.add(MOTE, st.between(10, W - 10), 0)
    p.waitUntil(t)
    p.glide(p.x + st.between(-10, 10), STAGE_H - 2, st.between(2, 3), loop(2, 10))
    p.hide()
  }
  return st.done()
}
