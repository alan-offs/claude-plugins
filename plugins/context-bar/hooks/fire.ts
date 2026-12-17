// Scene 6: the fire fight. Cyndaquil's line against Charmander's, evolving
// twice, under a smouldering sky with embers drifting up. Each stage fights
// with its own moves, as in the games and the anime:
//   1. Cyndaquil and Charmander trade Embers (three small flames a shot).
//   2. Quilava's Flame Wheel (rolling in a ring of fire) and Charmeleon's
//      Flamethrower (a stream of flame from the mouth).
//   3. Charizard takes to the air: Flamethrower from above and a diving
//      swoop; Typhlosion answers with Eruption (its neck flames burst and rain
//      molten fire) and an upward Flamethrower. The winner finishes with Fire
//      Blast (the 大-shaped blaze) or a full Eruption; the loser, scorched
//      black, runs or flies off.
import { SPRITES } from './sprites'
import { SP, STAGE_H, skin, type Anim, type Episode, type Face, type Skin } from './actor'
import {
  BOOM, JET_BURN, JET_GROW, energyOrb, explosion, fireBlast, fireball, flameJet, flameRing, loop, puff, scaled, seq, sky, still,
  tinted, twinkle,
} from './fx'
import { A, SPARK, Stage, clamp, goC, type Mon } from './kit'

// How much larger than its sprite each one is drawn, so each stage grows.
const K: Record<string, number> = {
  cyndaquil: 1.5,
  quilava: 1.8,
  typhlosion: 1.42,
  charmander: 1.45,
  charmeleon: 1.5,
  charizardG: 1.6,
  charizard: 1.35,
}
const CYN = ['cyndaquil', 'quilava', 'typhlosion']
const CHAR = ['charmander', 'charmeleon', 'charizardG']

// Skins built once per load.
const cache = new Map<string, Skin>()
const once = (key: string, make: () => Skin) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!)
const flashOf = (mon: string, color: string, op = 0.9) => once(`${mon}${color}${op}`, () => tinted(scaled(skin(mon), K[mon]!), color, op))
const EMBER_BALL = fireball(2.5, 9, 11)
const BIG_BALL = fireball(4, 16, 29)
const MAGMA = energyOrb(3, '#ffa21f', '#e0391a', '#ffd23f', 41, '#fff1a8')
const EXP_S = explosion(5, 3)
const EXP_M = explosion(9, 5)
const EXP_L = explosion(15, 7)
const BLAST = fireBlast(13, 3)
const SMOKE = puff(4, '#6f6a66', 3)
const DUST = puff(5, '#c8b48a', 5)
const SPARKLE = twinkle('#fff1a8')
const EMBER: Skin = { w: 2, h: 2, art: ['<rect width="2" height="2" fill="#ffb347"/>', '<rect width="2" height="2" fill="#ff6a1f"/>', '<rect width="1" height="1" fill="#ffd23f"/>'] }
const SCORCH: Skin = {
  w: 16,
  h: 3,
  art: [0.55, 0.35, 0.18].map(op => `<ellipse cx="8" cy="2" rx="8" ry="1.6" fill="#2a1a12" fill-opacity="${op}"/><path d="M5 1.5h1M10 1.5h1" stroke="#ff6a1f" stroke-opacity="${op}"/>`),
}

export const fireFight = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const span = clamp(W * 0.42, 190, 330)
  let seed = Math.floor(rand() * 1e6)

  // The backdrop: a dusk sky that deepens as the fight heats up.
  const dusk = st.add(sky(W, '#3a0d05', '#ff7a2a', 0.16), 0)
  dusk.once(seq([0, 1, 2], 18))
  const heat = st.add(sky(W, '#5a1205', '#ff9a3a', 0.26), 0)
  // Scorch marks lie on the ground under everyone.
  const scorches = Array.from({ length: 8 }, () => st.add(SCORCH, 0, 0))

  const [lLine, rLine] = rand() < 0.5 ? [CYN, CHAR] : [CHAR, CYN]
  const lineOf = new Map<Mon, string[]>()
  const big = (name: string, side: Face | { x: number }) => st.big(name, K[name]!, side)
  let L = big(lLine[0]!, -1)
  let R = big(rLine[0]!, 1)
  lineOf.set(L, lLine)
  lineOf.set(R, rLine)

  const other = (m: Mon) => (m === L ? R : L)
  const toward = (m: Mon): Face => (m === L ? 1 : -1)
  // Charizard in the air has no idle: it beats its wings.
  const idleA = (m: Mon) => A(m, m.mon === 'charizard' ? 'flap' : 'idle')
  const frame0 = (m: Mon) => (SP[m.mon]!.anim.idle ?? SP[m.mon]!.anim.flap)![0]!
  const pose0 = (m: Mon): Anim => ({ seq: [frame0(m)], ticks: [60] })
  const front = (m: Mon) => m.cx + m.face * (m.body + 1)
  const mouthAlt = (m: Mon) => m.alt + m.head * 0.62
  // Room behind `m` before its own edge of the strip.
  const room = (m: Mon) => Math.max(0, m === L ? m.cx - m.body - 10 : W - 10 - (m.cx + m.body))
  const settle = () => {
    const t = Math.max(L.at, R.at)
    for (const m of [L, R]) if (m.at < t) m.hold(idleA(m), t - m.at)
    return t
  }

  // ---- Effects ------------------------------------------------------------

  // A shot from centre (x, alt) to (toX, toAlt), leaving at `at`; resolves to its arrival.
  const fly = (s: Skin, x: number, alt: number, toX: number, toAlt: number, at: number, speed: number, face: Face) => {
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.turnTo(face)
    p.waitUntil(at)
    p.glide(toX - s.w / 2, toAlt - s.h / 2, Math.hypot(toX - x, toAlt - alt) / speed, loop(s.art.length, 3))
    p.hide()
    return p.at
  }
  const boom = (s: Skin, cx: number, alt: number, at: number) => {
    const p = st.add(s, cx - s.w / 2, Math.max(-s.h * 0.25, alt - s.h / 2))
    p.waitUntil(at)
    p.once(BOOM)
    p.hide()
  }
  const smoke = (cx: number, alt: number, at: number, n = 2) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(SMOKE, cx - SMOKE.w / 2 + st.between(-5, 5), alt)
      p.waitUntil(at + i * 0.18)
      p.glide(p.x + st.between(-4, 4), alt + 10, 0.95, seq([0, 1, 2, 3], 14))
      p.hide()
    }
  }
  const scorch = (cx: number, at: number) => {
    const s = scorches.find(a => a.at <= at)
    if (!s) return
    s.waitUntil(at)
    s.teleport(cx - SCORCH.w / 2, 0)
    s.hold(seq([0], 60), 2.5)
    s.hold(seq([1, 2], 30), 1)
    s.hide()
  }
  // A white flash over `m` as a blow lands at `at`, then a shove back.
  const flinch = (m: Mon, at: number, push: number, dir: Face) => {
    m.hold(idleA(m), Math.max(0, at - m.at))
    const ov = st.add(flashOf(m.mon, '#ffffff'), m.x, m.alt)
    ov.turnTo(m.face)
    for (const k of [0, 0.12]) {
      ov.showAt(at + k, frame0(m))
      ov.showAt(at + k + 0.06, -1)
    }
    ov.waitUntil(at + 0.2)
    m.hold(pose0(m), 0.2)
    if (push) m.moveTo(m.x + dir * Math.min(push, room(m)), 110, pose0(m), 1, 0, m.face)
  }
  // Caught in a stream of fire from `from` for `secs`: flashing orange, pushed slowly back.
  const burn = (m: Mon, from: number, secs: number, dir: Face) => {
    m.hold(idleA(m), Math.max(0, from - m.at))
    const ov = st.add(flashOf(m.mon, '#ff8a2a', 0.75), m.x, m.alt)
    ov.turnTo(m.face)
    for (let t = from, i = 0; t < from + secs; t += 0.08, i++) ov.showAt(t, i % 2 ? -1 : frame0(m))
    ov.showAt(from + secs, -1)
    ov.waitUntil(from + secs)
    const back = Math.min(16, room(m))
    // The overlay is drawn where `m` stood; it stays put while `m` holds, then `m` gives ground.
    m.hold(pose0(m), secs)
    if (back) m.moveTo(m.x + dir * back, 60, pose0(m), 1, 0, m.face)
    smoke(m.cx, m.head * 0.5, m.at - 0.2)
  }
  // A cone of fire from (mx, ma), pointing `deg` below level the way `face`
  // looks, `len` long; it grows out at `at` and burns for `secs`.
  const jet = (mx: number, ma: number, face: Face, len: number, deg: number, at: number, secs: number, h = 16) => {
    const J = flameJet(len, h, deg, seed++)
    const x = face === 1 ? mx - J.ox : mx - (J.skin.w - J.ox)
    const p = st.add(J.skin, x, ma - (J.skin.h - J.oy))
    p.turnTo(face)
    p.waitUntil(at)
    p.once(JET_GROW)
    p.hold(JET_BURN, secs)
    p.hide()
    return at + 0.15
  }

  // ---- Moves ----------------------------------------------------------------

  // Ember: three little flames spat in a spread.
  const ember = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S)
    S.once(A(S, 'shoot'))
    const at = S.at - 0.15
    let land = at
    const pass = at + Math.abs(X.cx - front(S)) / 190
    ;[0, 4, -3].forEach((dy, i) => {
      const toX = hit ? X.cx - dir * X.body * 0.5 : X.cx + dir * (W + 40)
      const t = fly(EMBER_BALL, front(S), mouthAlt(S), toX, X.head * 0.5 + dy, at + i * 0.12, 190, dir)
      if (hit) boom(EXP_S, toX, X.head * 0.5 + dy, t)
      if (i === 0) land = t
    })
    if (hit) {
      flinch(X, land, 8, dir)
      smoke(X.cx, X.head * 0.4, land + 0.3, 1)
    } else {
      // A hop clears it.
      X.hold(idleA(X), Math.max(0, pass - 0.3 - X.at))
      X.hop(idleA(X), 12, 0.55)
    }
    S.hold(idleA(S), 0.4)
  }
  // Both spit Embers at once; they meet in the middle with a bang.
  const emberClash = () => {
    const t = settle()
    for (const m of [L, R]) m.once(A(m, 'shoot'))
    const meet = (front(L) + front(R)) / 2
    const alt = (mouthAlt(L) + mouthAlt(R)) / 2
    let land = t
    for (const m of [L, R]) land = Math.max(land, fly(EMBER_BALL, front(m), mouthAlt(m), meet, alt, m.at - 0.15, 190, toward(m)))
    boom(EXP_M, meet, alt, land)
    for (const m of [L, R]) m.hold(idleA(m), land - m.at + 0.5)
  }
  // Flame Wheel: curls up in a ring of fire and rolls into the foe, or under
  // it as it leaps, and rolls home.
  const flameWheel = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S)
    const home = S.cx
    const ringR = Math.max(S.head * 0.45, 10)
    const ring = flameRing(ringR, seed++)
    S.hold(A(S, 'charge'), 0.5)
    const fire = st.add(ring, S.cx - ring.w / 2, S.head * 0.45 - ring.h / 2)
    fire.waitUntil(S.at)
    fire.hold(loop(4, 3), 0.25)
    S.hold(A(S, 'roll'), 0.25, 2)
    const to = hit ? X.cx - dir * (X.body + ringR * 0.6) : X.cx + dir * (X.body + ringR + 16)
    const t0 = S.at
    const passAt = t0 + Math.abs(X.cx - S.cx) / 230
    goC(S, to, 230, A(S, 'roll'), 2.5, 0, dir)
    fire.glide(to - ring.w / 2, fire.alt, S.at - t0, loop(4, 3))
    if (hit) {
      boom(EXP_M, X.cx - dir * X.body * 0.5, X.head * 0.5, S.at)
      fire.hide()
      flinch(X, S.at, 26, dir)
      X.hop(pose0(X), 4, 0.3)
      S.hop(A(S, 'roll'), 10, 0.5, home - S.w / 2)
      S.turnTo(dir)
    } else {
      // The foe leaps clear as it passes under; it turns and rolls back.
      X.hold(idleA(X), Math.max(0, passAt - 0.3 - X.at))
      X.hop(idleA(X), 16, 0.6)
      const back = S.at
      goC(S, home, 230, A(S, 'roll'), 2.5, 0, (dir === 1 ? -1 : 1) as Face)
      fire.glide(home - ring.w / 2, fire.alt, S.at - back, loop(4, 3))
      fire.hide()
      S.turnTo(dir)
    }
    S.hold(idleA(S), 0.4)
  }
  // Flamethrower from the ground: mouth wide, a stream of fire across the gap.
  const flamethrower = (S: Mon, X: Mon, hit: boolean, deg = 0) => {
    const dir = toward(S)
    const sh = A(S, 'shoot')
    S.once({ seq: sh.seq.slice(0, 2), ticks: sh.ticks.slice(0, 2) })
    const at = S.at
    const secs = 1.2
    const mx = front(S)
    const ma = mouthAlt(S)
    const tx = hit ? X.cx - dir * X.body * 0.4 : X.cx + dir * 30
    const reach = jet(mx, ma, dir, Math.hypot(tx - mx, ma - X.head * 0.5) + 6, deg, at, secs)
    S.hold({ seq: [sh.seq[2]!], ticks: [60] }, secs + 0.15)
    if (hit) burn(X, reach, secs, dir)
    else {
      X.hold(idleA(X), Math.max(0, at - 0.1 - X.at))
      X.hop(idleA(X), 16, 0.6)
      X.hop(idleA(X), 10, 0.45)
    }
    scorch(tx, at + secs * 0.5)
    S.hold(idleA(S), 0.3)
  }

  // ---- Charizard in the air ----------------------------------------------

  const flyH = Math.round(SP.charizard!.h * K.charizard!)
  const FLY_ALT = STAGE_H - flyH - 3
  const mouth = SPRITES.charizard.mouth
  const takeOff = (G: Mon): Mon => {
    G.hold(A(G, 'charge'), 0.9)
    G.hop(idleA(G), 4)
    const F = st.big('charizard', K.charizard!, { x: G.cx - (SP.charizard!.w * K.charizard!) / 2 })
    F.turnTo(G.face)
    G.hide()
    F.waitUntil(G.at)
    const p = st.add(DUST, G.cx - DUST.w / 2, 0)
    p.waitUntil(G.at)
    p.glide(p.x, 2, 0.9, seq([0, 1, 2, 3], 14))
    p.hide()
    F.glide(F.x, FLY_ALT, 0.7, A(F, 'flap'))
    F.hold(A(F, 'flap'), 0.3)
    return F
  }
  const flapA = (F: Mon) => A(F, 'flap')
  const flyMouth = (F: Mon) => ({
    x: F.face === 1 ? F.x + mouth.x * K.charizard! : F.x + F.w - mouth.x * K.charizard!,
    alt: F.alt + F.skin.h - mouth.y * K.charizard!,
  })
  // Hovers to where its fire reaches the foe at a steep angle, and breathes.
  const airFlamethrower = (F: Mon, X: Mon, hit: boolean) => {
    const dir = toward(F)
    const tx = X.cx - dir * X.body * 0.3
    const wantMouth = tx - dir * 70
    const cx = clamp(wantMouth - dir * (mouth.x * K.charizard! - F.w / 2), F.w / 2, W - F.w / 2)
    goC(F, cx, 90, flapA(F), 1, 2, dir)
    const m = flyMouth(F)
    const dx = Math.abs(tx - m.x)
    const dy = m.alt - X.head * 0.5
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI
    const at = F.at + 0.1
    const secs = 1.1
    const reach = jet(m.x, m.alt, dir, Math.hypot(dx, dy) + 8, deg, at, secs, 18)
    F.hold(flapA(F), secs + 0.3)
    if (hit) burn(X, reach, secs, dir)
    else {
      X.hold(idleA(X), Math.max(0, at - X.at))
      X.moveTo(X.x + dir * Math.min(24, room(X)), 120, A(X, 'walk'), 2, 0, X.face)
    }
    scorch(tx, at + 0.4)
  }
  // Dives at the foe, wings first, and climbs away.
  const swoop = (F: Mon, X: Mon, hit: boolean) => {
    const dir = toward(F)
    const home = F.cx
    const contact = X.cx - dir * (X.body + F.body * 0.4)
    F.glide(contact - F.w / 2, 4, Math.abs(contact - F.cx) / 200 + 0.1, flapA(F))
    if (hit) {
      st.spark(X.cx - dir * X.body * 0.6, X.head * 0.6, F.at, true)
      flinch(X, F.at, 22, dir)
    } else {
      X.hold(idleA(X), Math.max(0, F.at - 0.25 - X.at))
      X.hop(idleA(X), 3, 0.3, X.x + dir * Math.min(18, room(X)))
    }
    F.glide(home - F.w / 2, FLY_ALT, 0.6, flapA(F))
  }
  // Eruption: the flames round its neck flare and burst, and molten fire rains down on the foe.
  const eruption = (T: Mon, F: Mon, hit: boolean, full = false) => {
    const dir = toward(T)
    T.hold(A(T, 'charge'), 0.9)
    const at = T.at
    T.once(A(T, 'shoot'))
    T.hold({ seq: [A(T, 'shoot').seq[2]!], ticks: [60] }, 0.6)
    const neck = T.cx - dir * T.body * 0.2
    boom(full ? EXP_L : EXP_M, neck, T.head + 2, at)
    const n = full ? 6 : 4
    let first = Infinity
    for (let i = 0; i < n; i++) {
      const t = at + 0.15 + i * 0.16
      const apexX = (neck + F.cx) / 2 + st.between(-20, 20)
      const p = st.add(MAGMA, neck - MAGMA.w / 2, T.head)
      p.waitUntil(t)
      p.glide(apexX - MAGMA.w / 2, STAGE_H - MAGMA.h, 0.35, loop(3, 4))
      const tx = hit ? F.cx + st.between(-8, 8) : F.cx + dir * st.between(24, 40)
      const ta = hit ? F.alt + F.skin.h * 0.4 : 0
      p.glide(tx - MAGMA.w / 2, ta, 0.3, loop(3, 4))
      p.hide()
      boom(i === n - 1 && full ? EXP_L : EXP_S, tx, ta + 3, p.at)
      if (!hit) scorch(tx, p.at)
      first = Math.min(first, p.at)
    }
    if (hit) {
      F.hold(flapA(F), Math.max(0, first - F.at))
      const ov = st.add(flashOf('charizard', '#ffffff'), F.x, F.alt)
      ov.turnTo(F.face)
      for (const k of [0, 0.15, 0.3]) {
        ov.showAt(first + k, SP.charizard!.anim.flap![0]!)
        ov.showAt(first + k + 0.07, -1)
      }
      ov.waitUntil(first + 0.4)
      F.hold(flapA(F), 0.45)
      F.glide(F.x + dir * Math.min(14, Math.max(0, dir === 1 ? W - F.x - F.w - 4 : F.x - 4)), F.alt, 0.3, flapA(F))
    } else {
      // A barrel of wingbeats out of the way.
      F.hold(flapA(F), Math.max(0, at - F.at))
      const from = F.x
      F.glide(clamp(from + dir * 30, 2, W - F.w - 2), FLY_ALT, 0.35, flapA(F), 2)
      F.hold(flapA(F), 0.6)
      F.glide(from, FLY_ALT, 0.5, flapA(F))
    }
    T.hold(idleA(T), 0.3)
  }
  // Typhlosion's Flamethrower, up at the flier.
  const upFlame = (T: Mon, F: Mon, hit: boolean) => {
    const dir = toward(T)
    const sh = A(T, 'shoot')
    T.once({ seq: sh.seq.slice(0, 2), ticks: sh.ticks.slice(0, 2) })
    const at = T.at
    const mx = front(T)
    const ma = mouthAlt(T)
    const tx = F.cx - dir * F.body * 0.3
    const ta = F.alt + F.skin.h * 0.45
    const deg = -(Math.atan2(ta - ma, Math.abs(tx - mx)) * 180) / Math.PI
    const reach = jet(mx, ma, dir, Math.hypot(tx - mx, ta - ma) + (hit ? 4 : 30), deg, at, 1, 16)
    T.hold({ seq: [sh.seq[2]!], ticks: [60] }, 1.15)
    F.hold(flapA(F), Math.max(0, (hit ? reach : at - 0.1) - F.at))
    if (hit) {
      const ov = st.add(flashOf('charizard', '#ff8a2a', 0.75), F.x, F.alt)
      ov.turnTo(F.face)
      for (let t = reach, i = 0; t < reach + 1; t += 0.08, i++) ov.showAt(t, i % 2 ? -1 : SP.charizard!.anim.flap![0]!)
      ov.showAt(reach + 1, -1)
      ov.waitUntil(reach + 1)
      F.hold(flapA(F), 1)
    } else {
      F.glide(F.x, 0, 0.3, flapA(F))
      F.hold(flapA(F), 0.7)
      F.glide(F.x, FLY_ALT, 0.4, flapA(F))
    }
  }

  // ---- Evolution ------------------------------------------------------------

  const evolve = (old: Mon, next: string): Mon => {
    const t0 = old.at
    const neu = big(next, { x: old.cx - (SP[next]!.w * K[next]!) / 2 })
    neu.turnTo(old.face)
    lineOf.set(neu, lineOf.get(old)!)
    const was = st.add(flashOf(old.mon, '#ffffff', 1), old.x, 0)
    const will = st.add(flashOf(next, '#ffffff', 1), neu.x, 0)
    was.turnTo(old.face)
    will.turnTo(old.face)
    const wf = frame0(old)
    const nf = SP[next]!.anim.idle![0]!
    old.hide()
    let t = t0
    let d = 0.3
    was.showAt(t, wf)
    while (t < t0 + 2.4) {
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
    neu.waitUntil(t + 0.25)
    st.spark(neu.cx, neu.head * 0.6, t + 0.25, true)
    for (let i = 0; i < 4; i++) {
      const p = st.add(SPARKLE, neu.cx + st.between(-neu.body - 6, neu.body + 6), st.between(4, neu.head + 2))
      p.waitUntil(t + 0.25 + i * 0.12)
      p.hold(loop(2, 6), 0.5)
      p.hide()
    }
    neu.hold(idleA(neu), 0.8)
    return neu
  }

  // ---- The fight -----------------------------------------------------------

  goC(L, mid - span / 2, 42, A(L, 'walk'))
  goC(R, mid + span / 2, 42, A(R, 'walk'))
  settle()
  for (const m of [L, R]) {
    m.hold(idleA(m), 0.4)
    m.hop(idleA(m), 4)
    m.hold(idleA(m), 0.4)
  }

  // Stage 1: Embers.
  for (let i = 0; i < 3; i++) {
    settle()
    if (rand() < 0.3) emberClash()
    else {
      const S = rand() < 0.5 ? L : R
      ember(S, other(S), rand() < 0.75)
    }
    settle()
    for (const m of [L, R]) m.hold(idleA(m), st.between(0.3, 0.6))
  }
  settle()
  for (const m of [L, R]) m.hold(idleA(m), 0.4)
  L = evolve(L, lLine[1]!)
  R = evolve(R, rLine[1]!)

  // Stage 2: Flame Wheel against Flamethrower.
  let lastS = L
  for (let i = 0; i < 3; i++) {
    settle()
    // Each shows its signature move first; then whatever comes.
    const S = i === 0 ? (rand() < 0.5 ? L : R) : i === 1 ? other(lastS) : rand() < 0.5 ? L : R
    lastS = S
    const X = other(S)
    const hit = rand() < 0.75
    const signature = i < 2 || rand() < 0.75
    if (!signature) ember(S, X, hit)
    else if (S.mon === 'quilava') flameWheel(S, X, hit)
    else flamethrower(S, X, hit)
    settle()
    for (const m of [L, R]) m.hold(idleA(m), st.between(0.3, 0.6))
  }
  settle()
  for (const m of [L, R]) m.hold(idleA(m), 0.4)
  L = evolve(L, lLine[2]!)
  R = evolve(R, rLine[2]!)

  // Stage 3: the sky darkens; Charizard takes wing.
  const t3 = settle()
  heat.waitUntil(t3)
  heat.once(seq([0, 1, 2, 3], 15))
  const G = L.mon === 'charizardG' ? L : R
  const T = other(G)
  T.hold(A(T, 'charge'), 1.1)
  T.once(A(T, 'shoot'))
  const F = takeOff(G)
  if (G === L) L = F
  else R = F
  for (let i = 0; i < 3; i++) {
    settle()
    const hit = rand() < 0.7
    if (rand() < 0.5) rand() < 0.6 ? airFlamethrower(F, T, hit) : swoop(F, T, hit)
    else rand() < 0.55 ? eruption(T, F, hit) : upFlame(T, F, hit)
    settle()
    for (const m of [L, R]) m.hold(m === F ? flapA(F) : idleA(m), st.between(0.3, 0.6))
  }

  // The finisher.
  settle()
  if (rand() < 0.5) {
    // Fire Blast: a great fireball, and the 大 blazes up around Typhlosion.
    const dir = toward(F)
    const wantX = T.cx - dir * 90
    goC(F, clamp(wantX, F.w / 2, W - F.w / 2), 80, flapA(F), 1, 2, dir)
    F.hold(flapA(F), 0.5)
    const m = flyMouth(F)
    const land = fly(BIG_BALL, m.x, m.alt, T.cx, T.head * 0.5, F.at, 170, dir)
    F.hold(flapA(F), Math.max(0, land - F.at) + 1.6)
    T.hold(idleA(T), Math.max(0, land - T.at))
    boom(EXP_L, T.cx, T.head * 0.5, land)
    const charred = st.add(flashOf(T.mon, '#2a1a12', 0.85), T.x, 0)
    charred.turnTo(T.face)
    charred.waitUntil(land + 0.2)
    charred.hold(seq([frame0(T)], 60), 1.6)
    charred.hide()
    const b = st.add(BLAST, T.cx - BLAST.w / 2, 0)
    b.waitUntil(land + 0.1)
    b.hold(loop(3, 4), 1.4)
    b.hide()
    T.hold(pose0(T), 1.8)
    smoke(T.cx, T.head * 0.5, land + 1.2, 3)
    scorch(T.cx, land + 1.3)
    // Scorched black, it runs for its edge; Charizard roars fire at the sky and flies off.
    const away: Face = T === L ? -1 : 1
    T.moveTo(away === 1 ? W + 6 : -T.w - 6, 140, A(T, 'walk'), 2.6)
    T.hide()
    jet(flyMouth(F).x, flyMouth(F).alt, F.face, 26, -65, F.at, 0.7, 12)
    F.hold(flapA(F), 0.9)
    F.moveTo(away === 1 ? -F.w - 6 : W + 6, 120, flapA(F), 1.4, 2)
    F.hide()
  } else {
    // A full Eruption brings Charizard down.
    eruption(T, F, true, true)
    const ft = F.at
    const charred = st.add(flashOf('charizard', '#2a1a12', 0.85), F.x, F.alt)
    charred.turnTo(F.face)
    charred.waitUntil(ft)
    charred.hold(seq([SP.charizard!.anim.flap![0]!], 60), 0.5)
    charred.hide()
    F.hold(seq([SP.charizard!.anim.flap![0]!], 60), 0.5)
    F.glide(F.x, 0, 0.45)
    const p = st.add(DUST, F.cx - DUST.w / 2, 0)
    p.waitUntil(F.at)
    p.glide(p.x, 3, 0.9, seq([0, 1, 2, 3], 14))
    p.hide()
    smoke(F.cx, 6, F.at + 0.2, 3)
    F.hold(seq([SP.charizard!.anim.flap![0]!], 60), 0.9)
    // Typhlosion's flames roar up in triumph; Charizard limps into the air and away.
    T.hold(idleA(T), Math.max(0, F.at - T.at))
    T.hold(A(T, 'pose'), 1.2)
    T.once(A(T, 'shoot'))
    boom(EXP_M, T.cx - toward(T) * T.body * 0.2, T.head + 2, T.at - 0.3)
    T.hold(idleA(T), 0.6)
    const away: Face = F === L ? -1 : 1
    F.glide(F.x, FLY_ALT * 0.6, 0.6, flapA(F))
    F.moveTo(away === 1 ? W + 6 : -F.w - 6, 90, flapA(F), 1, 3)
    F.hide()
    T.hold(idleA(T), Math.max(0, F.at - T.at - 1))
    const tAway: Face = T === L ? -1 : 1
    T.moveTo(tAway === 1 ? W + 6 : -T.w - 6, 60, A(T, 'walk'))
    T.hide()
  }

  // The sky clears behind them; embers drift up all through the fight.
  const end = Math.max(L.at, R.at, F.at, T.at)
  heat.waitUntil(end - 1.2)
  heat.once(seq([2, 1, 0], 12))
  heat.hide()
  dusk.waitUntil(end - 0.6)
  dusk.once(seq([1, 0], 12))
  dusk.hide()
  for (let t = 1; t < end - 3; t += st.between(0.6, 1.4)) {
    const e = st.add(EMBER, st.between(10, W - 10), st.between(0, 6))
    e.waitUntil(t)
    e.glide(e.x + st.between(-14, 14), STAGE_H - 2, st.between(2, 3.2), loop(3, 8))
    e.hide()
  }
  return st.done()
}
