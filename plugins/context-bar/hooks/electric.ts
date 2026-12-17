// Scene 10: the electric brawl. A power plant at night in a thunderstorm:
// rain, pylons strung with sagging cables (their beacons blinking), the plant's
// windows flickering, and now and then lightning that lights up the sky.
//   1. Pikachu and Electabuzz square off, cheeks and fists crackling, and trade
//      Thunderbolts (jagged bolts that leap the gap, or meet in the middle with
//      a bang), Thunder Punch (a dash and a crackling fist) and Quick Attack
//      (a dash so fast it leaves afterimages). Whoever is struck stiffens and
//      flashes dark and yellow by turns, the cartoon shock, sparks all over.
//   2. Magnetons float in: Magnet Pull drags both fighters along the ground,
//      Thunder Wave leaves one paralysed (frozen, crackling), Zap Cannon fires
//      a great crackling orb. The fighters hit back.
//   3. Electrode rolls in, bumps into Electabuzz and is punched up and over
//      into the middle of everyone. It glows and flashes, swelling; panic.
//   4. Self-Destruct: a blinding flash, a huge blast, and the plant goes dark.
//      Everyone lies blackened, stars circling their heads.
//   5. Pikachu gets up, shakes it off and fires Thunder into the sky; lightning
//      strikes a pylon and the lights come back on. A victory pose, while the
//      others limp, float and roll away.
import { SP, STAGE_H, TICK, rng, skin, type Actor, type Anim, type Episode, type Face, type Skin } from './actor'
import { BOOM, PUFF_OUT, VOLT, cloud, energyOrb, explosion, fading, loop, puff, scaled, seq, sky, still, tinted, veil } from './fx'
import { A, BANG, STARS, Stage, clamp, cxAt, goC, leave, type Mon } from './kit'

// How much larger than its sprite each one is drawn.
const K: Record<string, number> = { pikachu: 1.2, electabuzz: 1.15, magneton: 1, electrode: 1.15 }
const MAG_ALT = 12 // Magnetons hover this high

// Skins built once per load.
const cache = new Map<string, Skin>()
const once = (key: string, make: () => Skin) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!)
const tintOf = (mon: string, color: string, op = 0.9, k = K[mon]!) => once(`${mon}${color}${op}${k}`, () => tinted(scaled(skin(mon), k), color, op))

// ---- Effects ----------------------------------------------------------------

// A lightning bolt from (0, 0) to (dx, dy) (y down): a jagged line with a fork
// off one joint, a soft glow round a yellow body and a white core, in three
// jitter frames. `ox`/`oy` is where its start sits in the skin.
const bolt = (dx: number, dy: number, seed: number, jag = 4) => {
  const rand = rng(seed)
  const pad = jag + 5
  const len = Math.max(1, Math.hypot(dx, dy))
  const n = Math.max(3, Math.round(len / 9))
  const [ux, uy] = [dx / len, dy / len]
  const [px, py] = [-uy, ux]
  const minX = Math.min(0, dx) - pad
  const minY = Math.min(0, dy) - pad
  const w = Math.ceil(Math.abs(dx) + 2 * pad)
  const h = Math.ceil(Math.abs(dy) + 2 * pad)
  const f = (v: number) => v.toFixed(1)
  const art = [0, 1, 2].map(() => {
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const j = i === 0 || i === n ? 0 : (rand() * 2 - 1) * jag
      return [(i / n) * dx + px * j - minX, (i / n) * dy + py * j - minY] as const
    })
    const main = 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')
    const [bx, by] = pts[1 + Math.floor(rand() * (n - 1))]!
    const side = rand() < 0.5 ? -1 : 1
    const bl = 4 + rand() * 6
    const fork = `M${f(bx)} ${f(by)}l${f((ux * 0.6 + px * side * 0.8) * bl)} ${f((uy * 0.6 + py * side * 0.8) * bl)}l${f(ux * bl * 0.5)} ${f(uy * bl * 0.5)}`
    return (
      `<g stroke-linejoin="bevel"><path d="${main}${fork}" stroke="#ffe14d" stroke-opacity=".3" stroke-width="5"/>` +
      `<path d="${main}${fork}" stroke="#fff36b" stroke-width="2"/><path d="${main}" stroke="#ffffff"/></g>`
    )
  })
  return { skin: { w, h, art } as Skin, ox: -minX, oy: -minY }
}

// Little zigzag sparks scattered over a w × h box, three frames: a body crackling.
const crackle = (w: number, h: number, seed: number): Skin => {
  const rand = rng(seed)
  const art = [0, 1, 2].map(() => {
    let d = ''
    let dots = ''
    for (let i = 0; i < 4 + Math.round(w / 12); i++) {
      const x = Math.round(2 + rand() * (w - 6))
      const y = Math.round(2 + rand() * (h - 6))
      d += rand() < 0.5 ? `M${x} ${y}l2 2l-1 1l3 2` : `M${x} ${y + 4}l2 -2l1 2l2 -3`
      if (rand() < 0.5) dots += `M${Math.round(rand() * w)} ${Math.round(rand() * h)}.5h1`
    }
    return `<path d="${d}" stroke="#fff36b"/><path d="${dots}" stroke="#ffffff"/>`
  })
  return { w, h, art }
}

// Magnet Pull: a wave arc travelling out (it faces right; flip for left).
const ARC: Skin = {
  w: 6,
  h: 13,
  art: ['<path d="M1 2Q5 6.5 1 11" stroke="#a8d8ff"/>', '<path d="M1 1Q6 6.5 1 12" stroke="#e0f2ff" stroke-width="1.5"/>'],
}
// Thunder Wave: a crackling ring of current, pulsing as it flies.
const WAVE_RING: Skin = {
  w: 11,
  h: 15,
  art: [
    '<ellipse cx="5.5" cy="7.5" rx="2.5" ry="5" stroke="#fff36b"/><path d="M5 1.5h1M5 13.5h1" stroke="#ffffff"/>',
    '<ellipse cx="5.5" cy="7.5" rx="4" ry="6.5" stroke="#ffe14d" stroke-dasharray="2 1"/><path d="M1 7.5h1M9 7.5h1" stroke="#ffffff"/>',
  ],
}
const ZAP_ORB = energyOrb(5, '#e8ff7a', '#8fd11f', '#fff36b', 51)
const EXP_S = explosion(5, 3, VOLT)
const EXP_M = explosion(9, 5, VOLT)
const BLAST = explosion(23, 7, VOLT)
const BLAST_FIRE = explosion(14, 11)
const SMOKE = puff(4, '#55555f', 3)

// The storm: rain streaks falling on a slant, three frames.
const rain = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  const art = [0, 1, 2].map(() => {
    let d = ''
    for (let i = 0; i < w / 5; i++) d += `M${Math.round(rand() * (w + 10))} ${Math.round(rand() * STAGE_H)}l-2 5`
    return `<path d="${d}" stroke="#9db8ff" stroke-opacity=".35"/>`
  })
  return { w, h: STAGE_H, art }
}

// Pylons along the strip with two cables sagging between them, dark against
// the sky: frame 0 their red beacons lit, 1 not. Each tower's centre x is in `xs`.
const pylons = (w: number, xs: number[]): Skin => {
  const leg = (x: number, y: number, s: number) => (x + s * (1 + (6 * (y - 8)) / 40)).toFixed(1)
  let d = ''
  for (const x of xs) {
    d += `M${x - 7} 48L${x - 1} 8M${x + 7} 48L${x + 1} 8M${x - 9} 13H${x + 9}M${x - 7} 19H${x + 7}`
    d += `M${leg(x, 19, -1)} 19L${leg(x, 28, 1)} 28L${leg(x, 38, -1)} 38L${leg(x, 48, 1)} 48`
    d += `M${leg(x, 19, 1)} 19L${leg(x, 28, -1)} 28L${leg(x, 38, 1)} 38L${leg(x, 48, -1)} 48`
  }
  const ends = [-40, ...xs, w + 40]
  let cables = ''
  for (let i = 0; i + 1 < ends.length; i++) {
    const [a, b] = [ends[i]!, ends[i + 1]!]
    for (const [dx, y, sag] of [[9, 13, 7], [7, 19, 6]] as const)
      for (const s of [-1, 1]) cables += `M${a + s * dx} ${y}Q${(a + b) / 2 + s * dx} ${y + sag} ${b + s * dx} ${y}`
  }
  const body = `<g stroke="#2c3550" stroke-opacity=".85"><path d="${d}"/><path d="${cables}" stroke-opacity=".6" shape-rendering="auto"/></g>`
  const beacons = `<path d="${xs.map(x => `M${x - 0.5} 6h1`).join('')}" stroke="#ff4d4d" stroke-width="2"/>`
  return { w, h: STAGE_H, art: [body + beacons, body] }
}

// The power plant: a block of windows, a stack, a cooling tower with steam.
// Frames 0-1: windows lit in two flicker patterns; 2: lights out.
const plant = (seed: number): Skin => {
  const rand = rng(seed)
  const w = 74
  const h = 36
  const body =
    `<ellipse cx="55" cy="5" rx="9" ry="4" fill="#5a6688" fill-opacity=".3"/><ellipse cx="60" cy="2" rx="6" ry="3" fill="#5a6688" fill-opacity=".22"/>` +
    `<rect x="7" y="4" width="4" height="12" fill="#232b44"/><rect y="14" width="40" height="22" fill="#232b44"/>` +
    `<path d="M46 36Q52 22 47 8H63Q58 22 64 36Z" fill="#29324c"/><path d="M0 14.5h40" stroke="#3a4566"/>`
  const wins: [number, number][] = []
  for (let x = 3; x < 38; x += 5) for (let y = 17; y < 34; y += 5) wins.push([x, y])
  const lit = wins.map(() => (rand() < 0.65 ? (rand() < 0.2 ? '#8fd8ff' : '#ffd86b') : ''))
  const frame = (flick: number) =>
    body +
    wins
      .map(([x, y], i) => {
        let c = lit[i]!
        if (flick === 2) c = ''
        else if (flick === 1 && rand() < 0.25) c = c ? '' : '#ffd86b'
        return `<rect x="${x}" y="${y}" width="2" height="2" fill="${c || '#2a3350'}"/>`
      })
      .join('') +
    (flick === 2 ? '' : `<rect x="8" y="3" width="2" height="1" fill="#ff4d4d"/>`)
  return { w, h, art: [frame(0), frame(1), frame(2)] }
}

export const electricBrawl = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const span = clamp(W * 0.42, 170, 320)
  let seed = Math.floor(rand() * 1e6)

  // ---- The backdrop (scripted at the end, once the length is known) ----------

  const skyA = st.add(sky(W, '#04050c', '#1c2444', 0.5), 0)
  const clouds = Array.from({ length: Math.ceil(W / 90) }, (_, i) => {
    const s = cloud(Math.round(st.between(46, 70)), '#2b3150', 0.75)
    return st.add(s, (i + st.between(-0.3, 0.3)) * 90 - 20, STAGE_H - s.h * 0.55)
  })
  // Lightning in the distance, reserved now so it draws behind everyone; the
  // first, long enough to reach a pylon's top, is for the finale.
  const skyBolts = Array.from({ length: 8 }, (_, i) => {
    const B = bolt(st.between(-12, 12), i ? st.between(24, 34) : STAGE_H + 2 - 40, seed + i, i ? 4 : 3)
    return { a: st.add(B.skin, -B.skin.w - 10, 0), B }
  })
  seed += 8
  const towerXs: number[] = []
  for (let x = W * st.between(0.08, 0.16); x < W; x += clamp(W / 3.2, 120, 260)) towerXs.push(Math.round(x))
  const towers = st.add(fading(pylons(W, towerXs), 3), 0)
  const plantA = st.add(fading(plant(seed++), 3), Math.round(W * st.between(0.6, 0.75) - 37), 0)

  // ---- The cast -----------------------------------------------------------------

  const pSide: Face = rand() < 0.5 ? -1 : 1
  const P = st.big('pikachu', K.pikachu!, pSide)
  const E = st.big('electabuzz', K.electabuzz!, (-pSide) as Face)
  const nMag = W < 520 ? 2 : 3
  const mags = Array.from({ length: nMag }, (_, i) => st.big('magneton', K.magneton!, (i % 2 ? 1 : -1) as Face, MAG_ALT))
  const D = st.big('electrode', K.electrode!, (-pSide) as Face)
  let active: Mon[] = [P, E]

  const isMag = (m: Mon) => m.mon === 'magneton'
  const idleA = (m: Mon) => A(m, 'idle')
  const frameOf = (m: Mon, name: string) => SP[m.mon]!.anim[name]![0]!
  const pose = (f: number): Anim => ({ seq: [f], ticks: [60] })
  const hurtPose = (m: Mon) => pose(frameOf(m, 'hurt'))
  const toward = (m: Mon, x: number): Face => (x >= m.cx ? 1 : -1)
  const front = (m: Mon) => m.cx + m.face * (m.body + 1)
  const chest = (m: Mon) => m.alt + m.head * 0.55
  // Room to move `dir`-wards before the edge of the strip.
  const room = (m: Mon, dir: Face) => Math.max(0, dir === 1 ? W - 6 - (m.cx + m.body) : m.cx - m.body - 6)
  // A Magneton never stands still: it bobs where it hovers.
  const hover = (m: Mon, secs: number) => {
    const base = m.alt
    for (let left = secs, up = true; left > 1e-3; up = !up) {
      const d = Math.min(0.4, left)
      m.glide(m.x, up && left > 0.2 ? base + 1.5 : base, d, idleA(m))
      left -= d
    }
  }
  const wait = (m: Mon, t: number) => {
    if (m.at >= t) return
    if (isMag(m)) hover(m, t - m.at)
    else m.hold(idleA(m), t - m.at)
  }
  const settle = (cast = active) => {
    const t = Math.max(...cast.map(m => m.at))
    for (const m of cast) wait(m, t)
    return t
  }
  const lead = (a: Anim, i: number) => a.ticks.slice(0, i).reduce((s, t) => s + t, 0) * TICK

  // A bolt from (x0, a0) to (x1, a1), heights from the ground, crackling from `at` for `secs`.
  const zapLine = (x0: number, a0: number, x1: number, a1: number, at: number, secs: number, jag = 4) => {
    const B = bolt(x1 - x0, a0 - a1, seed++, jag)
    const p = st.add(B.skin, x0 - B.ox, a0 - (B.skin.h - B.oy))
    p.waitUntil(at)
    p.hold(loop(3, 3), secs)
    p.hide()
  }
  const boom = (s: Skin, cx: number, alt: number, at: number, a: Anim = BOOM) => {
    const p = st.add(s, cx - s.w / 2, Math.max(-s.h * 0.25, alt - s.h / 2))
    p.waitUntil(at)
    p.once(a)
    p.hide()
  }
  const smoke = (cx: number, alt: number, at: number, n = 1) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(SMOKE, cx - SMOKE.w / 2 + st.between(-5, 5), alt)
      p.waitUntil(at + i * 0.2)
      p.glide(p.x + st.between(-4, 4), alt + 10, 0.9, PUFF_OUT)
      p.hide()
    }
  }
  // A shot of `s` from centre (x, alt) to (toX, toAlt); resolves to its arrival.
  const fly = (s: Skin, x: number, alt: number, toX: number, toAlt: number, at: number, speed: number, face: Face) => {
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.turnTo(face)
    p.waitUntil(at)
    p.glide(toX - s.w / 2, toAlt - s.h / 2, Math.hypot(toX - x, toAlt - alt) / speed, loop(s.art.length, 4))
    p.hide()
    return p.at
  }
  // Sparks crackling over `m`'s body from `at` for `secs`.
  const crackleOn = (m: Mon, at: number, secs: number) => {
    const s = once(`crackle-${m.mon}`, () => crackle(Math.round(2 * m.body + 8), Math.round(m.head), 7))
    const p = st.add(s, m.cx - s.w / 2, m.alt)
    p.waitUntil(at)
    p.hold(loop(3, 3), secs)
    p.hide()
  }
  // Two tints of `m` taking turns over it from `at` for `secs`, every `rate` s, on frame `f`.
  const strobe = (m: Mon, a: Skin, b: Skin, at: number, secs: number, f: number, rate = 0.07) => {
    const [x, y] = [st.add(a, m.x, m.alt), st.add(b, m.x, m.alt)]
    for (const o of [x, y]) o.turnTo(m.face)
    for (let t = at, i = 0; t < at + secs - 1e-6; t += rate, i++) {
      ;(i % 2 ? y : x).showAt(t, f)
      ;(i % 2 ? x : y).showAt(t, -1)
    }
    for (const o of [x, y]) {
      o.showAt(at + secs, -1)
      o.waitUntil(at + secs)
    }
  }
  // Struck by electricity at `at`: it stiffens in its hurt pose and flashes
  // dark and yellow by turns (the cartoon shock), crackling; then it's shoved
  // `push` px `dir`-wards.
  const zap = (m: Mon, at: number, secs: number, dir: Face, push: number) => {
    wait(m, at)
    strobe(m, tintOf(m.mon, '#1a1a22', 0.9), tintOf(m.mon, '#fff36b', 0.85), at, secs, frameOf(m, 'hurt'))
    crackleOn(m, at, secs)
    m.hold(hurtPose(m), secs)
    if (push && room(m, dir) > 0) m.moveTo(m.x + dir * Math.min(push, room(m, dir)), 120, hurtPose(m), 1, 0, m.face)
    m.hold(hurtPose(m), 0.15)
    smoke(m.cx, m.alt + m.head * 0.6, m.at - 0.2)
  }
  // A plain blow (Quick Attack): a white flash, then a shove.
  const flinch = (m: Mon, at: number, push: number, dir: Face) => {
    wait(m, at)
    const ov = st.add(tintOf(m.mon, '#ffffff'), m.x, m.alt)
    ov.turnTo(m.face)
    for (const k of [0, 0.12]) {
      ov.showAt(at + k, frameOf(m, 'hurt'))
      ov.showAt(at + k + 0.06, -1)
    }
    ov.waitUntil(at + 0.2)
    m.hold(hurtPose(m), 0.25)
    if (push && room(m, dir) > 0) m.moveTo(m.x + dir * Math.min(push, room(m, dir)), 140, hurtPose(m), 1, 0, m.face)
  }
  // Paralysed: frozen in its hurt pose for `secs`, crackling, with a yellow jolt now and then.
  const paralyse = (m: Mon, at: number, secs: number) => {
    wait(m, at)
    crackleOn(m, at, secs)
    const jolt = st.add(tintOf(m.mon, '#fff36b', 0.7), m.x, m.alt)
    jolt.turnTo(m.face)
    for (let t = at; t < at + secs - 0.1; t += st.between(0.35, 0.6)) {
      jolt.showAt(t, frameOf(m, 'hurt'))
      jolt.showAt(t + 0.07, -1)
    }
    jolt.waitUntil(at + secs)
    if (isMag(m)) m.glide(m.x, m.alt, secs, hurtPose(m))
    else m.hold(hurtPose(m), secs)
  }

  // ---- Moves ---------------------------------------------------------------

  // The cheek (Pikachu) or hands (Electabuzz) a bolt leaves from.
  const muzzle = (m: Mon) => ({ x: front(m), alt: m.mon === 'pikachu' ? m.alt + m.head * 0.45 : chest(m) })
  const firePose = (S: Mon) => {
    const sh = A(S, S.mon === 'pikachu' ? 'shock' : 'shoot')
    S.once(sh)
    return pose(sh.seq[sh.seq.length - 1]!)
  }
  // Thunderbolt: a jagged bolt leaps the gap; a miss is hopped and strikes the ground.
  const thunderbolt = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S, X.cx)
    S.turnTo(dir)
    const held = firePose(S)
    const at = S.at - 0.05
    const m = muzzle(S)
    st.spark(m.x, m.alt, at - 0.15)
    if (hit) {
      zapLine(m.x, m.alt, X.cx - dir * X.body * 0.3, chest(X), at, 0.5)
      zap(X, at, 0.6, dir, 14)
    } else {
      wait(X, at - 0.3)
      X.hop(idleA(X), 16, 0.6)
      const gx = X.cx + dir * (X.body + 10)
      zapLine(m.x, m.alt, gx, 0, at, 0.4)
      boom(EXP_S, gx, 2, at + 0.05)
    }
    S.hold(held, 0.5)
    S.hold(idleA(S), 0.3)
  }
  // Both fire at once; the bolts meet in the middle with a bang.
  const boltClash = (a: Mon, b: Mon) => {
    settle()
    a.turnTo(toward(a, b.cx))
    b.turnTo(toward(b, a.cx))
    const holds = [firePose(a), firePose(b)]
    const at = settle([a, b]) - 0.05
    const [ma, mb] = [muzzle(a), muzzle(b)]
    const meet = { x: (ma.x + mb.x) / 2, alt: (ma.alt + mb.alt) / 2 }
    zapLine(ma.x, ma.alt, meet.x, meet.alt, at, 0.9)
    zapLine(mb.x, mb.alt, meet.x, meet.alt, at, 0.9)
    for (let i = 0; i < 3; i++) st.spark(meet.x + st.between(-4, 4), meet.alt + st.between(-4, 4), at + 0.15 + i * 0.25)
    boom(EXP_M, meet.x, meet.alt, at + 0.85)
    a.hold(holds[0]!, 0.9)
    b.hold(holds[1]!, 0.9)
    for (const m of [a, b]) {
      const away = (-toward(m, meet.x)) as Face
      m.moveTo(m.x + away * Math.min(10, room(m, away)), 90, idleA(m), 1, 0, m.face)
    }
  }
  // Thunder Punch: the fist crackles, a dash in, a punch that jolts; then back.
  const thunderPunch = (S: Mon, X: Mon, hit: boolean, home = S.cx, push = 26) => {
    const dir = toward(S, X.cx)
    S.turnTo(dir)
    const pu = A(S, 'punch')
    S.hold(pose(pu.seq[0]!), 0.4)
    crackleOn(S, S.at - 0.4, 0.4)
    const contact = X.cx - dir * (X.body + S.body * 0.6)
    goC(S, contact, 220, A(S, 'walk'), 2.6, 0, dir)
    const t0 = S.at
    const hitAt = t0 + lead(pu, 2)
    if (!hit) {
      wait(X, t0 - 0.25)
      X.hop(idleA(X), 12, 0.5, X.x + dir * Math.min(30, room(X, dir)))
    }
    S.once(pu)
    const fx = contact + dir * (S.body + 4)
    if (hit) {
      boom(EXP_S, fx, chest(X), hitAt)
      st.spark(fx, chest(X), hitAt, true)
      zap(X, hitAt, 0.5, dir, push)
    } else st.spark(fx, chest(S), hitAt)
    S.hold(idleA(S), 0.2)
    goC(S, home, 120, A(S, 'walk'), 1.4, 0, dir)
  }
  // Quick Attack: a crouch, then a dash so fast it leaves afterimages.
  const quickAttack = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S, X.cx)
    S.turnTo(dir)
    const home = S.cx
    const at = A(S, 'attack')
    S.hold(pose(at.seq[0]!), 0.25)
    const contact = hit ? X.cx - dir * (X.body + S.body * 0.5) : X.cx + dir * (X.body + S.body + 8)
    const t0 = S.at
    if (!hit) {
      wait(X, t0)
      X.hop(idleA(X), 20, 0.45)
    }
    goC(S, clamp(contact, S.body + 6, W - S.body - 6), 420, pose(at.seq[1]!), 1, 0, dir)
    const ghost = tintOf(S.mon, '#fff6a0', 0.55)
    for (let t = t0; t < S.at - 0.02; t += 0.05) {
      const g = st.add(ghost, cxAt(S, t) - S.w / 2, S.alt)
      g.turnTo(dir)
      g.showAt(t, at.seq[1]!)
      g.showAt(t + 0.14, -1)
      g.waitUntil(t + 0.14)
    }
    if (hit) {
      st.spark(contact + dir * S.body * 0.7, chest(X), S.at, true)
      flinch(X, S.at, 18, dir)
    }
    S.once({ seq: at.seq.slice(2), ticks: at.ticks.slice(2) })
    S.hop(idleA(S), 8, 0.45, home - S.w / 2)
    S.turnTo(toward(S, X.cx))
    S.hold(idleA(S), 0.3)
  }

  // Magnet Pull: arcs ripple out from M, and X is dragged along the ground toward it.
  const magnetPull = (M: Mon, X: Mon) => {
    const dir = toward(M, X.cx)
    M.turnTo(dir)
    const at = M.at
    for (let i = 0; i < 4; i++) fly(ARC, front(M), chest(M), X.cx, chest(X), at + i * 0.2, 130, dir)
    hover(M, 1.3)
    wait(X, at + 0.4)
    st.pop(BANG, X, at + 0.4, 0.8, still, 2)
    const back = (-dir) as Face
    X.moveTo(X.x + back * Math.min(16, room(X, back)), 20, hurtPose(X), 1, 0, X.face)
  }
  // Thunder Wave: rings of current fly out; the one they hit is paralysed.
  const thunderWave = (M: Mon, X: Mon, secs: number) => {
    const dir = toward(M, X.cx)
    M.turnTo(dir)
    M.once(A(M, 'shoot'))
    let land = M.at
    for (let i = 0; i < 3; i++) land = fly(WAVE_RING, front(M), chest(M), X.cx, chest(X), M.at - 0.2 + i * 0.14, 160, dir)
    paralyse(X, land - 0.28, secs)
    hover(M, 0.4)
  }
  // Zap Cannon: a big crackling orb, slow and heavy, and a jolt where it lands.
  const zapCannon = (M: Mon, X: Mon, hit: boolean) => {
    const dir = toward(M, X.cx)
    M.turnTo(dir)
    M.once(A(M, 'shoot'))
    const at = M.at - 0.15
    if (hit) {
      const land = fly(ZAP_ORB, front(M), chest(M), X.cx, chest(X), at, 115, dir)
      boom(EXP_M, X.cx, chest(X), land)
      zap(X, land, 0.7, dir, 20)
    } else {
      const toX = X.cx + dir * (W + 40)
      const pass = at + Math.abs(X.cx - front(M)) / 115
      fly(ZAP_ORB, front(M), chest(M), toX, chest(X) - 2, at, 115, dir)
      wait(X, pass - 0.35)
      X.hop(idleA(X), 18, 0.6)
    }
    hover(M, 0.3)
  }

  // ---- 1: Pikachu against Electabuzz ----------------------------------------

  const pHome = mid + (pSide * span) / 2
  const eHome = mid - (pSide * span) / 2
  // Walking in takes about as long on any width.
  const pace = clamp((W - span) / 2 / 5, 45, 85)
  goC(P, pHome, pace, A(P, 'walk'), pace / 50)
  goC(E, eHome, pace * 0.85, A(E, 'walk'), pace / 55)
  settle()
  // Sizing each other up: cheeks spark, fists crackle.
  P.turnTo(toward(P, E.cx))
  E.turnTo(toward(E, P.cx))
  P.hold(idleA(P), 0.3)
  for (let i = 0; i < 2; i++) {
    P.once(A(P, 'shock'))
    st.spark(P.cx + P.face * P.body * 0.4, P.alt + P.head * 0.45, P.at - 0.2)
    P.hold(idleA(P), 0.25)
  }
  E.once(A(E, 'charge'))
  crackleOn(E, E.at - 0.3, 1)
  E.once(A(E, 'charge'))
  settle()

  const hitOdds = () => rand() < 0.75
  const first = rand() < 0.5 ? P : E
  const other = (m: Mon) => (m === P ? E : P)
  const melee = (S: Mon) => (S === P ? quickAttack(P, E, hitOdds()) : thunderPunch(E, P, hitOdds(), eHome))
  thunderbolt(first, other(first), hitOdds())
  settle()
  melee(other(first))
  settle()
  boltClash(P, E)
  settle()
  melee(first)
  settle()
  if (rand() < 0.5) {
    thunderbolt(other(first), first, hitOdds())
    settle()
  }
  for (const m of [P, E]) m.hold(idleA(m), 0.4)

  // ---- 2: the Magnetons ----------------------------------------------------

  const tm = settle()
  const magX = (i: number) => mid + (i - (nMag - 1) / 2) * 46
  mags.forEach((M, i) => {
    M.waitUntil(tm + i * 0.3)
    goC(M, magX(i), 70, A(M, 'walk'), 1, 2)
  })
  // The fighters look up from their fight.
  for (const m of [P, E]) {
    m.hold(idleA(m), 0.6)
    st.pop(BANG, m, m.at, 0.7, still, 2)
  }
  active = [P, E, ...mags]
  settle()
  const near = (m: Mon) => mags.reduce((a, b) => (Math.abs(b.cx - m.cx) < Math.abs(a.cx - m.cx) ? b : a))
  const mP = near(P)
  const mE = near(E) === mP ? mags.find(m => m !== mP)! : near(E)
  // Magnet Pull drags them both in, feet sliding.
  magnetPull(mP, P)
  magnetPull(mE, E)
  settle()
  thunderWave(mE, E, 2.6)
  zapCannon(mP, P, hitOdds())
  settle()
  // They hit back: Pikachu's Thunderbolt, Electabuzz's Thunder Punch from below.
  thunderbolt(P, mP, true)
  settle()
  P.turnTo(toward(P, E.cx))
  thunderPunch(E, mE, true, E.cx)
  settle()

  // ---- 3: Electrode rolls in ---------------------------------------------------

  const dSide: Face = E.cx > mid ? 1 : -1
  const t3 = settle()
  D.waitUntil(t3)
  const bump = E.cx + dSide * (E.body + D.body)
  const half = (D.cx + bump) / 2
  goC(D, half, 150, A(D, 'spin'), 2)
  D.hop(A(D, 'spin'), 8, 0.35, D.x + (bump - half) * 0.6)
  goC(D, bump, 150, A(D, 'spin'), 2)
  // Bonk: Electabuzz leaps, and the ball bounces back.
  wait(E, D.at)
  st.pop(BANG, E, D.at, 0.8, still, 2)
  E.hop(idleA(E), 10, 0.4)
  D.hop(A(D, 'spin'), 10, 0.45, D.x + dSide * Math.min(18, room(D, dSide)))
  D.turnTo((-dSide) as Face)
  E.turnTo(dSide)
  E.hold(idleA(E), 0.3)
  // Electabuzz punches it up and over everyone's heads, into the middle.
  thunderPunch(E, D, true, E.cx, 0)
  const landX = clamp(mid + st.between(-15, 15), D.w / 2, W - D.w / 2)
  D.hop(A(D, 'spin'), 22, 0.9, landX - D.w / 2)
  D.hop(A(D, 'spin'), 5, 0.3)
  active = [P, E, ...mags, D]
  E.turnTo(toward(E, D.cx))
  P.turnTo(toward(P, D.cx))
  for (const M of mags) M.turnTo(toward(M, D.cx))

  // It glows: white and red by turns, faster and faster, swelling; panic.
  const tg = settle()
  const gs = 2.8
  D.hold(idleA(D), gs)
  const swell = [1.15, 1.3, 1.45].map(k => once(`swell${k}`, () => tinted(scaled(skin('electrode'), K.electrode! * k), '#ff5a5a', 0.45)))
  swell.forEach((s, i) => {
    const p = st.add(s, D.cx - s.w / 2, D.alt)
    p.waitUntil(tg + 0.6 + i * 0.7)
    p.hold(pose(frameOf(D, 'idle')), i === 2 ? gs - 2 : 0.35)
    p.hide()
  })
  for (let t = tg, r = 0.28; t < tg + gs - 1e-3; t += r * 2, r = Math.max(0.05, r * 0.8))
    strobe(D, tintOf('electrode', '#ffffff', 0.9), tintOf('electrode', '#ff3b3b', 0.8), t, Math.min(r * 2, tg + gs - t), frameOf(D, 'idle'), r)
  for (const m of [P, E, ...mags]) {
    st.pop(BANG, m, tg + 0.4 + st.between(0, 0.3), 1.2, still, 2)
    wait(m, tg + 0.9)
    const away = (-toward(m, D.cx)) as Face
    if (isMag(m)) {
      // Shaking where it hovers.
      for (let i = 0; i < 6; i++) m.glide(m.x + (i % 2 ? 2 : -2), m.alt, 0.1, idleA(m))
      m.glide(m.x + away * Math.min(14, room(m, away)), m.alt, 0.5, idleA(m))
    } else {
      // Running for it, too late.
      m.moveTo(m.x + away * Math.min(34, room(m, away)), 140, A(m, 'walk'), 2.5)
    }
  }

  // ---- 4: Self-Destruct --------------------------------------------------------

  const tb = settle()
  boom(BLAST, D.cx, D.alt + D.head * 0.5, tb, seq([0, 1, 2, 3, 3, 4, 5], 8))
  boom(BLAST_FIRE, D.cx + st.between(-6, 6), D.alt + D.head * 0.4, tb + 0.3, seq([0, 1, 2, 3, 4, 5], 7))
  for (let i = 0; i < 4; i++) st.spark(D.cx + st.between(-30, 30), st.between(6, 36), tb + 0.1 + i * 0.12, true)
  smoke(D.cx, 4, tb + 0.6, 4)
  const white = st.add(veil(W, '#ffffff', 0.95, 3), 0)
  white.waitUntil(tb)
  white.once(seq([2, 1, 0], 4))
  white.hide()
  // Blown back, blackened, seeing stars.
  const out = new Map<Mon, number>([[P, 2.2], [E, 3], [D, 3.4], ...mags.map((m, i): [Mon, number] => [m, 2.6 + i * 0.2])])
  for (const [m, secs] of out) {
    const away = (-toward(m, D.cx)) as Face
    // Electrode's own soot shows once the blast has cleared it.
    if (m === D) m.hold(hurtPose(m), 0.75)
    else if (isMag(m)) m.glide(m.x + away * Math.min(18, room(m, away)), 0, 0.35, hurtPose(m))
    else m.moveTo(m.x + away * Math.min(22, room(m, away)), 160, hurtPose(m), 1, 0, m.face)
    const t = m.at
    const soot = st.add(tintOf(m.mon, '#141418', 0.85), m.x, m.alt)
    soot.turnTo(m.face)
    soot.showAt(t, frameOf(m, 'hurt'))
    soot.showAt(t + secs, -1)
    soot.waitUntil(t + secs)
    m.hold(hurtPose(m), secs)
    st.pop(STARS, m, t + 0.2, secs - 0.3, loop(4, 6))
    smoke(m.cx, m.alt + m.head * 0.5, t + 0.3)
  }

  // ---- 5: Pikachu gets up ---------------------------------------------------

  P.turnTo(toward(P, mid))
  P.hop(idleA(P), 5, 0.3)
  P.hop(idleA(P), 5, 0.3)
  for (let i = 0; i < 4; i++) P.moveTo(P.x + (i % 2 ? 3 : -3), 90, idleA(P), 1, 0, P.face)
  P.hold(idleA(P), 0.4)
  // Thunder: a bolt from Pikachu up into the clouds, and lightning answers on a pylon.
  const shock = A(P, 'shock')
  P.once(shock)
  const tt = P.at - 0.1
  zapLine(P.cx, P.alt + P.head - 2, P.cx + st.between(-8, 8), STAGE_H + 6, tt, 0.9, 5)
  zapLine(P.cx - 4, P.alt + P.head * 0.7, P.cx - 14, STAGE_H + 6, tt + 0.1, 0.7, 4)
  zapLine(P.cx + 4, P.alt + P.head * 0.7, P.cx + 14, STAGE_H + 6, tt + 0.2, 0.6, 4)
  boom(EXP_M, P.cx, P.alt + P.head - 4, tt)
  crackleOn(P, tt, 0.9)
  P.hold(pose(shock.seq[shock.seq.length - 1]!), 0.9)
  const tower = towerXs.reduce((a, b) => (Math.abs(b - P.cx) > Math.abs(a - P.cx) ? b : a))
  const tr = tt + 0.6
  P.hold(A(P, 'pose'), 1.6)
  for (let i = 0; i < 3; i++) st.spark(P.cx + st.between(-P.body, P.body), P.alt + st.between(8, P.head), P.at - 1.4 + i * 0.4)
  P.hold(idleA(P), 0.6)
  // The others limp, float and roll away.
  for (const m of [E, ...mags, D]) {
    const away = (-pSide) as Face
    m.turnTo(away)
    if (m === E) {
      m.hold(idleA(m), 0.5)
      m.hop(idleA(m), 3, 0.3)
      leave(m, W, away, clamp(W / 20, 30, 50), A(m, 'walk'), 0.7)
    } else if (isMag(m)) {
      // Floating up and away, wobbling.
      m.glide(m.x, MAG_ALT, 0.6, idleA(m))
      for (let i = 0; m.alt < STAGE_H + 4; i++) m.glide(m.x + (i % 2 ? 6 : -4) + away * 4, m.alt + 7, 0.5, A(m, 'walk'))
      m.hide()
    } else {
      m.hold(idleA(m), 0.6)
      leave(m, W, away, clamp(W / 11, 55, 90), A(m, 'spin'), 0.6)
    }
  }
  wait(P, Math.max(E.at, D.at, ...mags.map(m => m.at)) - 2.5)
  P.hold(A(P, 'pose'), 1)
  leave(P, W, pSide, clamp(W / 10, 60, 100), A(P, 'walk'), 1.4)

  // ---- The storm, start to end -------------------------------------------------

  const end = Math.max(...st.actors.map(a => a.at))
  // Fades in over frames f0 + 3n, + 2n, + n, then f0 (a `fading` skin of n frames).
  const fadeIn = (a: Actor, n: number, f0 = 0) => a.once(seq([f0 + 3 * n, f0 + 2 * n, f0 + n, f0], 10))
  skyA.once(seq([0, 1, 2, 3], 12))
  skyA.hold(seq([3], 60), end - skyA.at - 0.6)
  skyA.once(seq([2, 1, 0], 10))
  skyA.hide()
  for (const c of clouds) {
    c.glide(c.x + st.between(-30, 30), c.alt, end - 0.4, still)
    c.hide()
  }
  // The pylons' beacons blink all along.
  fadeIn(towers, 2)
  for (let i = 0; towers.at < end - 0.6; i++) towers.hold(seq([i % 2 ? 1 : 0], 60), 0.7)
  towers.once(seq([2, 4, 6], 10))
  towers.hide()
  // The windows flicker; they go dark with the blast and come back with the lightning.
  fadeIn(plantA, 3)
  const flicker = (until: number) => {
    while (plantA.at < until - 1e-3) plantA.hold(seq([rand() < 0.75 ? 0 : 1], 60), Math.min(st.between(0.4, 2), until - plantA.at))
  }
  flicker(tb)
  plantA.hold(seq([2], 60), tr - plantA.at)
  plantA.hold(seq([1, 2, 1, 2, 0], 5), 0.4)
  flicker(end - 0.6)
  plantA.once(seq([3, 6, 9], 10))
  plantA.hide()

  // Lightning now and then, and on the pylon after Pikachu's Thunder.
  const strikes: [number, number][] = [[tr, tower]]
  for (let t = st.between(2.5, 5); t < end - 2; t += st.between(6, 11))
    if (Math.abs(t - tb) > 2 && Math.abs(t - tr) > 2 && strikes.length < skyBolts.length) strikes.push([t, st.between(20, W - 20)])
  strikes.forEach(([t, x], i) => {
    const { a, B } = skyBolts[i]!
    a.teleport(x - B.ox, STAGE_H + 2 - (B.skin.h - B.oy))
    a.waitUntil(t)
    a.hold(loop(3, 2), i ? 0.2 : 0.35)
    a.hide()
    if (!i) boom(EXP_S, x, 40, t + 0.05)
  })
  const rainA = st.add(rain(W, seed++), 0)
  rainA.hold(loop(3, 4), end)
  rainA.hide()
  const flashA = st.add(veil(W, '#eef2ff', 0.5, 2), 0)
  for (const t of [...strikes.map(s => s[0]), tt].sort((p, q) => p - q)) {
    flashA.waitUntil(t)
    flashA.once(seq([1, 0], 4))
    flashA.hide()
    flashA.waitUntil(t + 0.2)
    flashA.once(seq([0], 4))
    flashA.hide()
  }
  return st.done()
}
