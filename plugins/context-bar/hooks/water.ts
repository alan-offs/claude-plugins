// Scene 9: the sea. Magikarp splashes about in the open sea, and four bullies
// gang up on it, each with one of its moves from the games and the anime:
//   Seadra: Water Gun (a jet of water) or Smokescreen (a cloud of ink, out
//     of which Magikarp comes facing the wrong way, baffled).
//   Tentacruel: Poison Sting (a volley of purple needles) or Wrap.
//   Starmie: Swift (a stream of stars) or Rapid Spin.
//   Seaking, last: Horn Attack, tossing Magikarp into the air.
// Magikarp flops back down, glows and evolves into Gyarados, and a storm
// breaks. Gyarados roars, Hyper Beams one pair of bullies clean out of the
// sea and whips up a Twister that flings the other pair after them, each
// vanishing in a twinkle. Then Lapras glides in singing: Gyarados calms, the
// storm clears to a sunset, and the two swim off together.
import { STAGE_H, pix, rng, skin, type Anim, type Episode, type Face, type Skin } from './actor'
import {
  BOOM, JET_BURN, JET_GROW, WATER, beam, explosion, fading, flameJet, loop, outlined, puff, rect, scaled, seq, sky, still, sun, tinted,
  twinkle, veil,
} from './fx'
import { A, BANG, HEART, PULSE, Stage, clamp, cxAt, goC, morph, type Mon } from './kit'

const WL = 11 // the sea's surface, px above the bottom of the strip
const HORIZON = 21 // the far horizon
const KG = 0.66 // Gyarados is drawn this size, to fit the strip
const KL = 0.85

// ---- Props ------------------------------------------------------------------

const DROP: Skin = { w: 1, h: 2, art: [pix(['w', 'b'], { w: '#ffffff', b: '#a8e4ff' })] }
// A bubble rising (frame 0) and popping (1).
const bubble = (color: string): Skin => ({
  w: 4,
  h: 4,
  art: [
    `<circle cx="2" cy="2" r="1.4" stroke="${color}" stroke-opacity=".85" shape-rendering="auto"/>`,
    `<path d="M0 0.5h1M3 0.5h1M0 3.5h1M3 3.5h1" stroke="${color}" stroke-opacity=".6"/>`,
  ],
})
const BUBBLE = bubble('#d8f4ff')
const POISON = bubble('#c060f0')
// A ripple spreading on the surface.
const RIPPLE: Skin = {
  w: 23,
  h: 4,
  art: [5, 8, 11].map(
    (rx, i) => `<ellipse cx="11.5" cy="2" rx="${rx}" ry="1.5" stroke="#e6fbff" stroke-opacity="${(0.8 - i * 0.22).toFixed(2)}" shape-rendering="auto"/>`,
  ),
}
const DOTS = outlined(['X.X.X'], '#ffffff', '#24476b')
const HUH = outlined(['XXX', '..X', '.X.', '...', '.X.'], '#ffe14d', '#5a3a00')
const SWEAT: Skin = { w: 3, h: 4, art: [pix(['.w.', 'wbw', 'bbb', '.b.'], { w: '#ffffff', b: '#7fd8ff' })] }
const NEEDLE: Skin = { w: 6, h: 2, art: [pix(['dppppw', '.dddd.'], { d: '#6a2a90', p: '#c060f0', w: '#ffffff' })] }
const STAR: Skin = {
  w: 5,
  h: 5,
  art: [
    pix(['..Y..', '.YYY.', 'YYWYY', '.YYY.', '.Y.Y.'], { Y: '#ffe14d', W: '#ffffff' }),
    pix(['Y...Y', '.YYY.', '.YWY.', '.YYY.', 'Y...Y'], { Y: '#ffd23f', W: '#ffffff' }),
  ],
}
const INK = puff(9, '#2a2238', 13)
const note = (color: string): Skin => ({ w: 5, h: 7, art: [pix(['..XX.', '..X.X', '..X..', '..X..', 'XXX..', 'XXX..', '.X...'], { X: color })] })
const NOTES = ['#7fd8ff', '#ff9ad5', '#ffe14d', '#b48cff'].map(note)
const SPLASH_M = explosion(8, 7, WATER)
const SPLASH_L = explosion(12, 11, WATER)
const BLAST = explosion(9, 5)
const TWINK = twinkle('#ffffff')
const SPARKLE = twinkle('#bfeaff')
const GULL: Skin = { w: 5, h: 3, art: [pix(['X...X', '.X.X.', '..X..'], { X: '#eef3f8' }), pix(['.....', 'XX.XX', '..X..'], { X: '#eef3f8' })] }

// Scenery: the day sun, a far island with a palm, a couple of rocks.
const SUN_DAY: Skin = {
  w: 16,
  h: 16,
  art: ['<circle cx="8" cy="8" r="7.5" fill="#fff3b0" fill-opacity=".22"/><circle cx="8" cy="8" r="4" fill="#fff6c8"/>'],
}
const ISLAND: Skin = {
  w: 44,
  h: 14,
  art: [
    '<path d="M0 14Q10 8 22 7Q34 8 44 14Z" fill="#2c5a40" fill-opacity=".6"/>' +
      '<path d="M25 8Q26 4 24 1" stroke="#5a4630" stroke-opacity=".8" shape-rendering="auto"/>' +
      '<path d="M24 1.5l-4 2M24 1.5l4 1.5M24 1.5l-2 -1M24 1.5l3 -1" stroke="#3f7a3a" stroke-opacity=".85" shape-rendering="auto"/>',
  ],
}
const ROCKS: Skin = { w: 14, h: 6, art: ['<path d="M0 6L3 1L6 2L8 6ZM7 6L10 3L14 6Z" fill="#4a5560" fill-opacity=".65"/>'] }

// The far sea, horizon to bottom, in bands, glinting: frames 0-1 by day, 2-3
// at sunset (and each again fainter, to fade in and out: see `fading`).
const SEA_N = 4
const seaBack = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  const top = STAGE_H - HORIZON
  const glints = Array.from({ length: Math.ceil(w / 22) }, () => [rand() * w, top + 2 + rand() * (HORIZON - 4), 2 + rand() * 4] as const)
  const body = (cols: string[], glint: string, k: number) => {
    const bh = HORIZON / cols.length
    const bands = cols
      .map((c, i) => `<rect y="${(top + i * bh).toFixed(1)}" width="${w}" height="${(bh + 0.5).toFixed(1)}" fill="${c}" fill-opacity=".5"/>`)
      .join('')
    const lines = glints
      .filter((_, i) => i % 2 === k)
      .map(([x, y, l]) => `M${x.toFixed(0)} ${y.toFixed(0)}.5h${l.toFixed(0)}`)
      .join('')
    return `${bands}<path d="M0 ${top}.5h${w}" stroke="#e6fbff" stroke-opacity=".35"/><path d="${lines}" stroke="${glint}" stroke-opacity=".6"/>`
  }
  const DAY = ['#5aa8e6', '#4596da', '#3884cc', '#2c72bd', '#2262ad']
  const DUSK = ['#c07a98', '#9a6aa2', '#76609e', '#564e8e', '#3c3c7a']
  return fading({ w, h: STAGE_H, art: [body(DAY, '#ffffff', 0), body(DAY, '#ffffff', 1), body(DUSK, '#ffd08a', 0), body(DUSK, '#ffd08a', 1)] })
}

// The near water, drawn over the swimmers' lower halves: a translucent band
// with a rolling crest. Frames 0-2 by day, 3-5 in the storm (dark and
// choppy), 6-8 at sunset (and fainter copies, to fade).
const FRONT_N = 9
const seaFront = (w: number): Skin => {
  const h = WL + 3
  // One path: the crest is stroked, and the fill closes it beyond the strip's
  // edges, where its outline can't be seen.
  const frame = (fill: string, line: string, op: number, ph: number, amp: number) => {
    let d = `M-2 ${Math.round(3 + Math.sin(ph) * amp)}`
    for (let x = 4; x <= w + 4; x += 4) d += `L${x} ${Math.round(3 + Math.sin(x / 9 + ph) * amp)}`
    return `<path d="${d}L${w + 4} ${h + 2}L-2 ${h + 2}Z" fill="${fill}" fill-opacity="${op}" stroke="${line}" stroke-opacity=".75" shape-rendering="auto"/>`
  }
  const set = (fill: string, line: string, op: number, amp: number) => [0, 2.1, 4.2].map(ph => frame(fill, line, op, ph, amp))
  return fading({
    w,
    h,
    art: [...set('#2f86d8', '#cdeeff', 0.42, 1), ...set('#1a3048', '#e8f4ff', 0.6, 2.2), ...set('#4a3f86', '#ffc89a', 0.42, 1)],
  })
}
// Fading in from frame `f` of a `fading` skin of `n` frames, and out to nothing.
const fadeIn = (f: number, n: number) => seq([f + 3 * n, f + 2 * n, f + n, f], 10)
const fadeOut = (f: number, n: number) => seq([f + n, f + 2 * n, f + 3 * n], 8)

// Rain streaks, falling in three frames.
const rain = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  const drops = Array.from({ length: Math.ceil(w / 7) }, () => [Math.round(rand() * w), rand() * STAGE_H] as const)
  const art = [0, 1, 2].map(
    f =>
      `<path d="${drops.map(([x, y]) => `M${x} ${Math.round((y + f * 16) % STAGE_H)}l-2 6`).join('')}" stroke="#b8cff0" stroke-opacity=".45" shape-rendering="auto"/>`,
  )
  return { w, h: STAGE_H, art }
}

// A fork of lightning from the top of the strip down to the horizon: two shapes.
const bolt = (seed: number): Skin => {
  const rand = rng(seed)
  const h = STAGE_H - HORIZON + 2
  const w = 15
  const art = [0, 1].map(() => {
    let x = 7
    let d = 'M7 0'
    let branch = ''
    for (let y = 4; y <= h; y += 4) {
      x = clamp(x + (rand() - 0.5) * 7, 2, 12)
      d += `L${x.toFixed(0)} ${y}`
      if (!branch && y > 8 && rand() < 0.3) branch = `M${x.toFixed(0)} ${y}l${rand() < 0.5 ? -3 : 3} 4l0 3`
    }
    return `<path d="${d}${branch}" stroke="#9fc4ff" stroke-width="3" stroke-opacity=".5"/><path d="${d}${branch}" stroke="#ffffff"/>`
  })
  return { w, h, art }
}

// A waterspout: rings of spray widening upward, turning frame by frame.
const TWISTER: Skin = (() => {
  const w = 30
  const h = STAGE_H - 2
  const art = [0, 1, 2, 3].map(f => {
    let s = `<path d="M${w / 2 - 4} ${h}L${w / 2 + 4} ${h}L${w - 1} 2L1 2Z" fill="#7fd8ff" fill-opacity=".18"/>`
    for (let k = 0; k < 11; k++) {
      const y = h - 3 - k * 4
      const rx = 3 + k * 1.1
      const cx = w / 2 + Math.sin(k * 0.8 + f * 1.6) * 2.5
      const col = ['#e6fbff', '#7fd8ff', '#4fb4f0'][(k + f) % 3]
      s += `<ellipse cx="${cx.toFixed(1)}" cy="${y}" rx="${rx.toFixed(1)}" ry="1.6" stroke="${col}" stroke-opacity="${(0.55 + 0.04 * k).toFixed(2)}" shape-rendering="auto"/>`
    }
    return s
  })
  return { w, h, art }
})()

// Gyarados's roar: rings bursting from its jaws.
const ROAR: Skin = {
  w: 41,
  h: 41,
  art: [4, 8, 12, 16, 20].map(
    (r, i) =>
      `<circle cx="20.5" cy="20.5" r="${r}" stroke="#e0f4ff" stroke-width="${i < 2 ? 2 : 1}" stroke-opacity="${(0.9 - i * 0.16).toFixed(2)}" shape-rendering="auto"/>`,
  ),
}

// Gyarados's mouth in sprite pixels (from its crop's top-left), roaring
// (charge) and lunging to fire (the last shoot frame).
const G_ROAR = { x: 90, y: 20 }
const G_FIRE = { x: 98, y: 28 }
const G_CROP = { w: 104, h: 67 }

const other = (f: Face): Face => (f === 1 ? -1 : 1)

export const seaScene = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const u = clamp(W * 0.85, 320, 720)
  let seed = Math.floor(rand() * 1e6)

  // ---- The scenery and the cast, drawn back to front ----------------------

  const daySky = st.add(sky(W, '#4a9ee8', '#cfefff', 0.3), 0)
  const duskSky = st.add(sky(W, '#ff7a5a', '#ffd08a', 0.32), 0)
  const sunX = W * st.between(0.68, 0.86)
  const daySun = st.add(SUN_DAY, sunX - SUN_DAY.w / 2, STAGE_H - SUN_DAY.h - 2)
  const DUSK_SUN = sun(11, '#ffb36b')
  const duskSun = st.add(DUSK_SUN, sunX - DUSK_SUN.w / 2, HORIZON - 1)
  const island = st.add(ISLAND, W * st.between(0.06, 0.28), HORIZON - 3)
  const rocks = st.add(ROCKS, W * st.between(0.42, 0.6), HORIZON - 2)
  const gulls = [0, 1].map(() => st.add(GULL, -8, st.between(STAGE_H - 12, STAGE_H - 6)))
  const back = st.add(seaBack(W, seed++), 0)
  const storm = st.add(veil(W, '#0a1020', 0.45), 0)

  // Magikarp swims in from one side; the bullies come in pairs, one pair from each.
  const flip: Face = rand() < 0.5 ? 1 : -1
  const M = st.mon('magikarp', other(flip))
  const SD = st.mon('seadra', other(flip))
  const SM = st.mon('starmie', other(flip))
  const TC = st.mon('tentacruel', flip)
  const SK = st.mon('seaking', flip)
  // Everyone in the water is made now, so the near water draws over them all.
  const G = st.big('gyarados', KG, -1)
  const L = st.big('lapras', KL, flip)
  const was = st.add(tinted(skin('magikarp'), '#ffffff'), -80)
  const will = st.add(tinted(scaled(skin('gyarados'), KG), '#ffffff'), -80)
  const fury = st.add(tinted(scaled(skin('gyarados'), KG), '#ff4d4d', 0.55), -80)

  const front = st.add(seaFront(W), 0)
  const rainA = st.add(rain(W, seed++), 0)

  const bullies = [SD, SM, TC, SK]
  const home = new Map<Mon, number>([
    [SD, mid - flip * 0.2 * u],
    [SM, mid - flip * 0.34 * u],
    [TC, mid + flip * 0.2 * u],
    [SK, mid + flip * 0.34 * u],
  ])
  const mc = mid - flip * 0.03 * u
  // Entrances and exits keep pace with the width, so a wide strip doesn't drag.
  const pace = (base: number, k: number) => clamp(W / k, base, base * 2.2)

  // ---- Helpers ---------------------------------------------------------------

  const idleA = (m: Mon) => A(m, 'idle')
  const hurtA = (m: Mon) => A(m, 'hurt')
  // One frame of an animation (the last by default), held.
  const pose = (m: Mon, name: string, i = -1): Anim => {
    const a = A(m, name)
    return { seq: [a.seq[i < 0 ? a.seq.length + i : i]!], ticks: [60] }
  }
  const part = (a: Anim, n: number): Anim => ({ seq: a.seq.slice(0, n), ticks: a.ticks.slice(0, n) })
  const wait = (m: Mon, t: number) => m.hold(idleA(m), Math.max(0, t - m.at))
  const swim = (m: Mon, cx: number, speed = 50, face?: Face) => goC(m, cx, speed, A(m, 'walk'), 1, 1, face)
  const face = (m: Mon, X: Mon) => m.turnTo(X.cx > m.cx ? 1 : -1)
  const mouth = (m: Mon) => ({ x: m.cx + m.face * (m.body + 1), alt: m.alt + m.head * 0.72 })
  const settle = (...ms: Mon[]) => {
    const t = Math.max(...ms.map(m => m.at))
    for (const m of ms) wait(m, t)
    return t
  }
  // A prop over `m`'s head from `at`, kept inside the strip, rising `rise` px.
  const over = (s: Skin, m: Mon, at: number, secs: number, a: Anim = still, rise = 2) => {
    const p = st.add(s, m.cx - s.w / 2, Math.min(STAGE_H - s.h - Math.max(0, rise), m.alt + m.head + 1))
    p.waitUntil(at)
    p.glide(p.x, p.alt + rise, secs, a)
    p.hide()
  }
  // Drops of spray thrown up from the surface at `cx`, falling back in.
  const spray = (cx: number, at: number, n = 5, reach = 14, up = 10) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(DROP, cx + st.between(-3, 3), WL - 1)
      p.waitUntil(at)
      const dx = st.between(-reach, reach)
      p.glide(cx + dx * 0.5, WL + st.between(up * 0.4, up), st.between(0.18, 0.26))
      p.glide(cx + dx, WL - 2, st.between(0.2, 0.32))
      p.hide()
    }
  }
  const ripple = (cx: number, at: number) => {
    const p = st.add(RIPPLE, cx - RIPPLE.w / 2, WL - 3)
    p.waitUntil(at)
    p.once(seq([0, 1, 2], 9))
    p.hide()
  }
  const boom = (s: Skin, cx: number, alt: number, at: number) => {
    const p = st.add(s, cx - s.w / 2, Math.max(0, alt - s.h / 2))
    p.waitUntil(at)
    p.once(BOOM)
    p.hide()
  }
  const twinkleAt = (cx: number, alt: number, at: number, s = TWINK, secs = 0.7) => {
    const p = st.add(s, cx - s.w / 2, alt)
    p.waitUntil(at)
    p.hold(loop(2, 5), secs)
    p.hide()
  }
  // Magikarp's Splash: it flops up out of the water and back, to no effect.
  const splashHop = (m: Mon, h = 9) => {
    spray(m.cx, m.at, 3)
    m.hop(A(m, 'walk'), h, 0.5)
    spray(m.cx, m.at, 5)
    ripple(m.cx, m.at)
  }
  // Struck at `at`: the hurt frame, shoved `push` px the way `dir` points.
  const flinch = (m: Mon, at: number, push: number, dir: Face, secs = 0.6) => {
    wait(m, at)
    m.hold(hurtA(m), 0.12)
    const cx = clamp(m.cx + dir * push, m.body + 6, W - m.body - 6)
    if (Math.abs(cx - m.cx) > 0.5) goC(m, cx, 90, hurtA(m), 1, 0, m.face)
    m.hold(hurtA(m), secs)
  }
  // Spins about (turning each step) to centre (cx, alt) over `secs`.
  const spinTo = (m: Mon, cx: number, alt: number, secs: number, a: Anim) => {
    const n = Math.max(1, Math.ceil(secs / 0.12))
    const x0 = m.cx
    const a0 = m.alt
    for (let i = 1; i <= n; i++) {
      m.turnTo(other(m.face))
      m.glide(x0 + ((cx - x0) * i) / n - m.w / 2, a0 + ((alt - a0) * i) / n, secs / n, a)
    }
  }
  // Blasted out of the sea: it spins up and away to the corner on `dir`'s side, and twinkles out.
  const blastOff = (m: Mon, dir: Face) => {
    const ex = dir === 1 ? W - 8 : 8
    spinTo(m, ex, STAGE_H - m.skin.h - 1, 0.9, hurtA(m))
    m.hide()
    twinkleAt(ex, STAGE_H - 7, m.at, TWINK, 0.8)
  }
  const jet = (mx: number, ma: number, dir: Face, len: number, deg: number, at: number, secs: number, h = 11) => {
    const J = flameJet(len, h, deg, seed++, WATER)
    const x = dir === 1 ? mx - J.ox : mx - (J.skin.w - J.ox)
    const p = st.add(J.skin, x, ma - (J.skin.h - J.oy))
    p.turnTo(dir)
    p.waitUntil(at)
    p.once(JET_GROW)
    p.hold(JET_BURN, secs)
    p.hide()
    return at + 0.15
  }
  // A shot from centre (x, alt) to (toX, toAlt), leaving at `at`; resolves to its arrival.
  const fly = (s: Skin, x: number, alt: number, toX: number, toAlt: number, at: number, speed: number, dir: Face, a: Anim = still) => {
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.turnTo(dir)
    p.waitUntil(at)
    p.glide(toX - s.w / 2, toAlt - s.h / 2, Math.hypot(toX - x, toAlt - alt) / speed, a)
    p.hide()
    return p.at
  }
  // Bubbles rising from below, popping at the surface.
  const bubbles = (cx: number, at: number, n = 3, s = BUBBLE) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(s, cx + st.between(-6, 6), st.between(0, 3))
      p.waitUntil(at + i * st.between(0.15, 0.3))
      p.glide(p.x + st.between(-2, 2), WL - 2, st.between(0.5, 0.8), seq([0], 60))
      p.once(seq([1], 6))
      p.hide()
    }
  }

  // ---- The bullies' moves ---------------------------------------------------

  // Seadra's Water Gun: a jet of water from its snout.
  const waterGun = (S: Mon, X: Mon) => {
    face(S, X)
    const dir = S.face
    S.once(part(A(S, 'shoot'), 3))
    const at = S.at
    const secs = 1
    const m = mouth(S)
    const tx = X.cx - dir * X.body * 0.3
    const ta = X.alt + X.head * 0.5
    const deg = (Math.atan2(m.alt - ta, Math.abs(tx - m.x)) * 180) / Math.PI
    const reach = jet(m.x, m.alt, dir, Math.hypot(tx - m.x, m.alt - ta) + 4, deg, at, secs)
    S.hold(pose(S, 'shoot'), secs + 0.15)
    flinch(X, reach, 12, dir, secs - 0.3)
    spray(X.cx, reach + 0.1, 4)
    spray(X.cx, reach + 0.5, 4)
    S.hold(idleA(S), 0.3)
  }
  // Seadra's Smokescreen: inky clouds swallow Magikarp, which comes out facing the wrong way.
  const smokescreen = (S: Mon, X: Mon) => {
    face(S, X)
    const dir = S.face
    S.once(part(A(S, 'shoot'), 3))
    const at = S.at
    const m = mouth(S)
    let land = at
    for (let i = 0; i < 3; i++)
      land = fly(INK, m.x, m.alt, X.cx + st.between(-6, 6), X.head * 0.5 + st.between(-3, 3), at + i * 0.12, 160, dir, seq([0], 60))
    S.hold(pose(S, 'shoot'), 0.4)
    for (let i = 0; i < 7; i++) {
      const p = st.add(INK, X.cx - INK.w / 2 + st.between(-13, 13), st.between(0, X.head * 0.5))
      p.waitUntil(land + i * 0.08)
      p.hold(seq([1, 2], 14), 1.4)
      p.once(seq([3], 14))
      p.hide()
    }
    wait(X, land + 0.8)
    X.turnTo(other(X.face))
    X.hold(idleA(X), 1)
    over(HUH, X, X.at - 0.3, 1.1, PULSE)
    X.hop(idleA(X), 3)
    X.hold(idleA(X), 0.4)
    face(X, S)
    X.hop(idleA(X), 3)
    S.hold(idleA(S), 0.3)
  }
  // Tentacruel's Poison Sting: a volley of purple needles; Magikarp fizzes purple.
  const poisonSting = (S: Mon, X: Mon) => {
    face(S, X)
    const dir = S.face
    S.once(part(A(S, 'shoot'), 2))
    const at = S.at
    let land = at
    const m = { x: S.cx + dir * (S.body - 2), alt: S.alt + S.head * 0.45 }
    for (let i = 0; i < 4; i++) {
      const tx = X.cx - dir * X.body * 0.4
      const t = fly(NEEDLE, m.x, m.alt + st.between(-2, 2), tx, X.head * 0.5 + st.between(-3, 3), at + i * 0.1, 210, dir)
      st.spark(tx, X.head * 0.5, t)
      if (i === 0) land = t
    }
    S.hold(pose(S, 'shoot'), 0.5)
    flinch(X, land, 6, dir, 0.7)
    bubbles(X.cx, land + 0.3, 4, POISON)
    S.hold(idleA(S), 0.3)
  }
  // Tentacruel's Wrap: it surges in, lashes its tentacles round and squeezes.
  const wrap = (S: Mon, X: Mon) => {
    face(S, X)
    const dir = S.face
    const back = S.cx
    swim(S, X.cx - dir * (X.body + S.body * 0.4), 110, dir)
    S.once(A(S, 'slam'))
    const at = S.at - 0.15
    st.spark(X.cx - dir * X.body * 0.3, X.head * 0.55, at)
    wait(X, at)
    // Squeezed: it shakes in the coils.
    const x0 = X.x
    for (let i = 0; i < 8; i++) X.glide(x0 + (i % 2 ? 1 : -1), X.alt, 0.08, hurtA(X))
    X.glide(x0, X.alt, 0.04, hurtA(X))
    S.hold(pose(S, 'slam'), Math.max(0, X.at - S.at))
    st.spark(X.cx, X.head * 0.6, X.at - 0.2)
    X.hold(hurtA(X), 0.4)
    swim(S, back, 70, other(dir))
    face(S, X)
  }
  // Starmie's Swift: a stream of stars arcing into Magikarp.
  const swift = (S: Mon, X: Mon) => {
    face(S, X)
    const dir = S.face
    S.once(part(A(S, 'shoot'), 2))
    const at = S.at
    const m = mouth(S)
    let land = at
    const tx = X.cx - dir * X.body * 0.3
    const ta = X.head * 0.55
    for (let i = 0; i < 5; i++) {
      const p = st.add(STAR, m.x - STAR.w / 2, m.alt)
      p.waitUntil(at + i * 0.1)
      p.glide((m.x + tx) / 2 - STAR.w / 2, STAGE_H - 8 - (i % 2) * 4, 0.32, loop(2, 4))
      p.glide(tx - STAR.w / 2, ta - STAR.h / 2, 0.28, loop(2, 4))
      p.hide()
      st.spark(tx, ta, p.at)
      if (i === 0) land = p.at
    }
    S.hold(pose(S, 'shoot'), 0.5)
    flinch(X, land, 8, dir, 0.8)
    S.hold(idleA(S), 0.3)
  }
  // Starmie's Rapid Spin: it spins in like a top, bounces off and spins home.
  const rapidSpin = (S: Mon, X: Mon) => {
    face(S, X)
    const dir = S.face
    const back = S.cx
    S.hold(A(S, 'spin'), 0.3, 2)
    goC(S, X.cx - dir * (X.body + S.body), 190, A(S, 'spin'), 2.5, 0, dir)
    st.spark(X.cx - dir * X.body * 0.5, X.head * 0.5, S.at, true)
    flinch(X, S.at, 14, dir, 0.5)
    goC(S, back, 150, A(S, 'spin'), 2.5, 0, other(dir))
    S.turnTo(dir)
    S.hold(idleA(S), 0.3)
  }
  // Seaking's Horn Attack: it charges, and Magikarp goes flying end over end, then back in with a splash.
  const hornAttack = (S: Mon, X: Mon) => {
    face(S, X)
    const dir = S.face
    const back = S.cx
    swim(S, S.cx - dir * 10, 30, dir)
    S.hold(idleA(S), 0.3)
    swim(S, X.cx - dir * (X.body + S.body * 0.5), 200, dir)
    S.once(A(S, 'attack'))
    const at = S.at - 0.2
    st.spark(X.cx - dir * X.body * 0.5, X.head * 0.5, at, true)
    spray(X.cx, at, 6, 16, 14)
    wait(X, at)
    const top = STAGE_H - X.skin.h - 1
    const land = clamp(X.cx + dir * 22, X.body + 6, W - X.body - 6)
    spinTo(X, (X.cx + land) / 2, top, 0.55, hurtA(X))
    spinTo(X, land, 0, 0.45, hurtA(X))
    boom(SPLASH_M, X.cx, WL, X.at)
    spray(X.cx, X.at, 7, 18, 14)
    ripple(X.cx, X.at + 0.1)
    face(X, S)
    X.hold(hurtA(X), 1)
    S.hold(pose(S, 'attack'), 0.3)
    swim(S, back, 60, other(dir))
    face(S, X)
  }

  // ---- The scenery comes up --------------------------------------------------

  daySky.once(seq([0, 1, 2, 3], 12))
  daySun.showAt(0.6, 0)
  for (const a of [island, rocks]) a.showAt(0.3, 0)
  back.once(fadeIn(0, SEA_N))
  front.once(fadeIn(0, FRONT_N))
  for (const [i, g] of gulls.entries()) {
    g.waitUntil(0.5 + i * 1.3)
    const from = rand() < 0.5 ? -8 : W + 4
    g.teleport(from, g.alt)
    g.turnTo(from < 0 ? 1 : -1)
    g.glide(from < 0 ? W + 4 : -8, g.alt + st.between(-3, 3), W / st.between(28, 40), loop(2, 14))
    g.hide()
  }

  // ---- Magikarp, alone: Splash, Splash, nothing ------------------------------

  swim(M, mc, pace(45, 10))
  M.hold(idleA(M), 0.6)
  splashHop(M)
  M.hold(idleA(M), 0.3)
  splashHop(M, 11)
  M.hold(idleA(M), 0.4)
  over(DOTS, M, M.at, 1.4)
  M.hold(idleA(M), 1.5)

  // ---- The bullies arrive and laugh at it -----------------------------------

  const t1 = M.at - 0.8
  for (const b of bullies) {
    b.waitUntil(t1 + st.between(0, 0.6))
    swim(b, home.get(b)!, pace(55, 8))
    face(b, M)
  }
  // Magikarp looks one way, then the other.
  M.turnTo(other(flip))
  M.hold(idleA(M), 1.2)
  M.turnTo(flip)
  M.hold(idleA(M), 0.8)
  const t2 = settle(M, ...bullies)
  over(SWEAT, M, t2, 1, still, -3)
  for (const b of bullies) {
    b.hold(idleA(b), st.between(0, 0.3))
    b.hop(idleA(b), 3, 0.25)
    b.hop(idleA(b), 3, 0.25)
  }
  M.hold(idleA(M), 0.4)
  splashHop(M, 7)

  // ---- They pick on it in turns; it keeps splashing --------------------------

  const order = [SD, TC, SM]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  for (const S of [...order, SK]) {
    settle(M, ...bullies)
    face(M, S)
    M.hold(idleA(M), 0.3)
    if (S === SD) (rand() < 0.55 ? waterGun : smokescreen)(S, M)
    else if (S === TC) (rand() < 0.5 ? poisonSting : wrap)(S, M)
    else if (S === SM) (rand() < 0.5 ? swift : rapidSpin)(S, M)
    else hornAttack(S, M)
    settle(M, ...bullies)
    if (S !== SK) {
      // Back to the middle; a defiant splash, or just a sigh.
      swim(M, mc, 30)
      if (rand() < 0.65) splashHop(M, 6)
      else over(DOTS, M, M.at, 1)
      M.hold(idleA(M), 0.5)
    }
  }

  // ---- Magikarp evolves; the storm breaks -----------------------------------

  // It drags itself back to the middle, and begins to glow.
  settle(M, ...bullies)
  swim(M, mc, 25)
  M.hold(idleA(M), 0.4)
  for (let i = 0; i < 5; i++) twinkleAt(M.cx + st.between(-14, 14), st.between(4, 22), M.at - 0.3 + i * 0.12, SPARKLE, 0.5)
  bubbles(M.cx, M.at - 0.4, 3)
  const t4 = M.at
  const gx = clamp(mc, 34, W - 34)
  was.waitUntil(t4)
  was.teleport(M.x, M.alt)
  was.turnTo(M.face)
  will.waitUntil(t4)
  will.teleport(gx - will.w / 2, 0)
  will.turnTo(M.face)
  M.hide()
  const born = morph(was, will, t4, A(M, 'idle').seq[0]!, A(G, 'idle').seq[0]!, 2.6)
  G.waitUntil(born - 0.3)
  G.teleport(gx - G.w / 2, 0)
  G.turnTo(M.face)
  G.waitUntil(born)
  boom(SPLASH_L, G.cx, WL, born)
  spray(G.cx, born, 9, 26, 16)
  ripple(G.cx - 14, born + 0.1)
  ripple(G.cx + 14, born + 0.2)
  for (const b of bullies) {
    wait(b, born)
    over(BANG, b, born + st.between(0, 0.2), 1.1, still, 1)
  }

  // The sky goes black and the rain comes.
  daySky.hold(seq([3], 60), Math.max(0, born - daySky.at))
  daySky.once(seq([2, 1, 0], 10))
  daySky.hide()
  daySun.waitUntil(born)
  daySun.hide()
  storm.waitUntil(born - 0.4)
  storm.once(seq([0, 1, 2, 3], 10))
  rainA.waitUntil(born)

  // Gyarados roars: rings burst from its jaws, it shakes with fury; the bullies tremble.
  G.hold(idleA(G), 1.1)
  const gm = (p: { x: number; y: number }) => ({
    x: G.cx + G.face * (p.x - G_CROP.w / 2) * KG,
    alt: G.alt + (G_CROP.h - p.y) * KG,
  })
  const roar = (secs: number) => {
    const t = G.at
    const m = gm(G_ROAR)
    for (let i = 0; i < 3; i++) {
      const r = st.add(ROAR, m.x - ROAR.w / 2, Math.max(0, m.alt - ROAR.h / 2))
      r.waitUntil(t + 0.1 + i * 0.35)
      r.once(seq([0, 1, 2, 3, 4], 5))
      r.hide()
    }
    const x0 = G.x
    for (let k = 0; k < secs / 0.1; k++) G.glide(x0 + (k % 2 ? 1 : -1), G.alt, 0.1, pose(G, 'charge'))
    G.glide(x0, G.alt, 0.05, pose(G, 'charge'))
    return t
  }
  const tr = roar(1.6)
  for (const b of bullies) {
    wait(b, tr)
    const x0 = b.x
    for (let k = 0; k < 14; k++) b.glide(x0 + (k % 2 ? 1 : -1), b.alt, 0.1, idleA(b))
    b.glide(x0, b.alt, 0.05, idleA(b))
    over(SWEAT, b, tr + 0.3, 0.9, still, -3)
  }

  // Hyper Beam: a blazing orange beam that blows one pair clean away.
  const near = (s: Face) => bullies.filter(b => (b.cx - G.cx) * s > 0)
  let sideA: Face = rand() < 0.5 ? 1 : -1
  if (!near(sideA).length) sideA = other(sideA)
  const sideB = other(sideA)
  // Gyarados's frames are big, so it goes straight from the roar to the
  // lunge that fires (a chunk of the strip holds only so many of them).
  G.hold(pose(G, 'charge'), Math.max(0.5, ...bullies.map(b => b.at - G.at)))
  for (const b of bullies) wait(b, G.at)
  G.turnTo(sideA)
  G.hold(pose(G, 'charge'), 0.4)
  G.hold(pose(G, 'shoot'), 0.12)
  const fireAt = G.at
  const fm = gm(G_FIRE)
  const len = Math.max(40, Math.round(sideA === 1 ? W - fm.x + 4 : fm.x + 4))
  const STEPS = 12
  const HB = beam(len, STEPS, '#ffd27a', '#ff7a1a')
  const hb = st.add(HB, sideA === 1 ? fm.x : fm.x - len, fm.alt - HB.h / 2)
  hb.turnTo(sideA)
  const grow = 0.3
  const burn = 1.1
  for (let i = 1; i <= STEPS; i++) hb.showAt(fireAt + (grow * (i - 1)) / STEPS, (i - 1) * 2 + (i % 2))
  for (let t = fireAt + grow, i = 0; t < fireAt + grow + burn; t += 0.06, i++) hb.showAt(t, (STEPS - 1) * 2 + (i % 2))
  hb.waitUntil(fireAt + grow + burn)
  hb.hide()
  G.hold(pose(G, 'shoot'), grow + burn)
  for (const b of near(sideA)) {
    const hit = fireAt + (grow * Math.abs(b.cx - fm.x)) / len
    boom(BLAST, b.cx, b.alt + b.head * 0.5, hit)
    wait(b, hit)
    b.hold(hurtA(b), 0.25)
    blastOff(b, sideA)
  }
  G.hold(idleA(G), 0.5)

  // Twister: a waterspout whirls out, sweeps up the other pair and flings them off.
  const rest = near(sideB).sort((a, b) => Math.abs(a.cx - G.cx) - Math.abs(b.cx - G.cx))
  settle(G, ...rest)
  G.turnTo(sideB)
  const tStart = roar(0.8)
  const tw = st.add(TWISTER, G.cx + sideB * (G.body + 12) - TWISTER.w / 2, 0)
  tw.waitUntil(tStart + 0.4)
  tw.hold(loop(4, 3), 0.6)
  const endX = rest.length ? rest[rest.length - 1]!.cx : clamp(G.cx + sideB * (G.body + 60), 20, W - 20)
  const t0w = tw.at
  const x0w = tw.cx
  const speed = 75
  tw.glide(endX - TWISTER.w / 2, 0, Math.abs(endX - x0w) / speed + 0.01, loop(4, 3))
  const tEnd = tw.at
  rest.forEach((b, i) => {
    wait(b, t0w + Math.abs(b.cx - x0w) / speed)
    spinTo(b, endX, 10 + i * 12, Math.max(0.3, tEnd - b.at), hurtA(b))
    spinTo(b, endX, 12 + i * 12, 0.6, hurtA(b))
  })
  tw.hold(loop(4, 3), Math.max(0.6, ...rest.map(b => b.at - tw.at)))
  for (const b of rest) blastOff(b, sideB)
  spray(endX, tw.at, 8, 22, 14)
  tw.hide()
  G.hold(idleA(G), Math.max(0, tw.at - G.at) + 0.6)

  // Alone, it rages at the sky.
  G.turnTo(sideA)
  roar(1.2)
  G.hold(idleA(G), 0.8)

  // ---- Lapras sings, and the storm passes ------------------------------------

  const lFrom: Face = rand() < 0.5 ? 1 : -1
  const lx = clamp(G.cx + lFrom * (G.body + L.body + 16), L.body + 6, W - L.body - 6)
  L.teleport(lFrom === 1 ? W + 2 : -L.w - 2)
  L.waitUntil(G.at - 2.4)
  swim(L, lx, pace(40, 12))
  L.turnTo(other(lFrom))
  L.hold(idleA(L), 0.3)
  L.once(part(A(L, 'shoot'), 2))
  const sing = L.at
  const singFor = 4.2
  L.hold(pose(L, 'shoot'), singFor)
  const m0 = mouth(L)
  for (let t = sing, i = 0; t < sing + singFor; t += 0.35, i++) {
    const n = NOTES[i % NOTES.length]!
    const p = st.add(n, m0.x - n.w / 2, m0.alt)
    p.waitUntil(t)
    p.glide(m0.x + (G.cx - m0.x) * st.between(0.3, 0.8) - n.w / 2, Math.min(STAGE_H - n.h, m0.alt + st.between(6, 14)), st.between(1.1, 1.6), still)
    p.hide()
  }
  // Gyarados turns to the song; its fury ebbs (a red glow flickering out), and it calms.
  wait(G, sing + 0.6)
  face(G, L)
  G.hold(idleA(G), 1.4)
  fury.waitUntil(sing + 0.6)
  fury.teleport(G.x, G.alt)
  fury.turnTo(G.face)
  const g0 = A(G, 'idle').seq[0]!
  for (let t = sing + 0.6, i = 0; t < sing + 2.4; t += 0.15, i++) fury.showAt(t, i % 2 ? -1 : g0)
  fury.showAt(sing + 2.4, -1)
  fury.waitUntil(sing + 2.4)
  const calm = sing + 1.8
  over(HEART, G, calm + 0.6, 1.6, PULSE, 4)
  over(HEART, L, calm + 1, 1.6, PULSE, 4)

  // Lightning all through the storm, away from Gyarados; then it clears to a sunset.
  for (let t = born + 1.2; t < calm - 0.8; t += st.between(1.4, 2.6)) {
    // Somewhere clear of the cast, if a few tries find it.
    const cast = [G, ...bullies].filter(m => m.frames.some(f => f.v >= 0 && f.t <= t)).map(m => cxAt(m, t))
    let x = st.between(10, W - 25)
    for (let k = 0; k < 6 && cast.some(c => Math.abs(c - x - 7) < 32); k++) x = st.between(10, W - 25)
    const b = st.add(bolt(seed++), x, HORIZON - 2)
    b.waitUntil(t)
    b.hold(seq([0], 60), 0.1)
    b.hide()
    b.waitUntil(t + 0.16)
    b.hold(seq([1], 60), 0.08)
    b.hide()
    const f = st.add({ w: W, h: STAGE_H, art: [rect(W, STAGE_H, '#eef4ff', 0.28)] }, 0)
    f.waitUntil(t)
    f.hold(still, 0.08)
    f.hide()
  }
  rainA.hold(loop(3, 4), Math.max(0, calm - rainA.at))
  rainA.hide()
  storm.hold(seq([3], 60), Math.max(0, calm - storm.at))
  storm.once(seq([2, 1, 0], 14))
  storm.hide()

  // Off they swim together, Lapras ahead, notes trailing.
  settle(G, L)
  G.turnTo(lFrom)
  L.turnTo(lFrom)
  G.hold(idleA(G), 0.6)
  L.hold(idleA(L), 0.6)
  const off = pace(32, 14)
  L.moveTo(lFrom === 1 ? W + 4 : -L.w - 4, off, A(L, 'walk'), 1, 1)
  L.hide()
  G.moveTo(lFrom === 1 ? W + 4 : -G.w - 4, off, A(G, 'walk'), 1, 1)
  G.hide()
  const end = Math.max(G.at, L.at)
  // Lapras sings on as they go.
  for (let t = L.at - Math.abs(L.x - lx + L.w / 2) / off, i = 0; t < L.at - 0.6; t += 0.5, i++) {
    const n = NOTES[i % NOTES.length]!
    const x = cxAt(L, t) + lFrom * L.body * 0.8
    if (x < 4 || x > W - 4) continue
    const p = st.add(n, x - n.w / 2, L.head * 0.8)
    p.waitUntil(t)
    p.glide(p.x - lFrom * st.between(4, 12), Math.min(STAGE_H - n.h, p.alt + st.between(6, 12)), 1.2, still)
    p.hide()
  }

  // ---- The backdrop through the storm and into the sunset ---------------------

  duskSky.waitUntil(calm)
  duskSky.once(seq([0, 1, 2, 3], 14))
  duskSky.hold(seq([3], 60), Math.max(0, end - 0.8 - duskSky.at))
  duskSky.once(seq([2, 1, 0], 10))
  duskSky.hide()
  duskSun.waitUntil(calm + 0.5)
  duskSun.once(seq([0, 1, 2, 3], 14))
  duskSun.hold(seq([3], 60), Math.max(0, end - 0.6 - duskSun.at))
  duskSun.hide()
  for (const a of [island, rocks]) {
    a.waitUntil(end - 0.4)
    a.hide()
  }
  back.hold(loop(2, 40), calm - back.at)
  back.hold(loop(2, 40, 2), Math.max(0, end - 0.5 - back.at))
  back.once(fadeOut(2, SEA_N))
  back.hide()
  front.hold(loop(3, 9, 0), born - front.at)
  front.hold(loop(3, 6, 3), calm - front.at)
  front.hold(loop(3, 10, 6), Math.max(0, end - 0.5 - front.at))
  front.once(fadeOut(6, FRONT_N))
  front.hide()
  // Bubbles now and then all through.
  for (let t = 1; t < end - 2; t += st.between(0.8, 1.8)) bubbles(st.between(10, W - 10), t, 1)
  return st.done()
}
