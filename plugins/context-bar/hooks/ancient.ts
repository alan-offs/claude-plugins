// Scene 13: Salamence against the ancient Pokémon. A prehistoric canyon at
// dusk: strata of red rock with fossils and amber showing, cycads and ferns,
// a dig site's stakes and string, a volcano smoking far off, pebbles
// trickling down the cliffs. Salamence strides in and roars; the fossils glint
// and the ancients wake, climbing out of the rock to challenge it in waves:
//   1. Kabutops (Aqua Jet, a dash in a spray of water, and Slash) with
//      Omastar (Hydro Pump, Spike Cannon, and Withdraw into its shell to block).
//   2. Armaldo (X-Scissor, Rock Blast) with Cradily (Ancient Power, glowing
//      rocks that circle it and are hurled; Giga Drain, sapping green orbs).
//   3. Tyrantrum (Head Smash, a charge that cracks the ground; Rock Slide) with
//      Aerodactyl overhead (Rock Slide from above, Sky Attack, a glowing dive).
// Salamence beats them all: Dragon Claw (glowing slashes), Flamethrower,
// Dragon Breath, Crunch (dark jaws), Dragon Tail (a sweeping arc), Fly (up off
// the top of the strip and down on the foe), and for the last wave Draco
// Meteor: an orb fired skyward that bursts into a rain of meteors, the canyon
// shaking. The beaten burrow back into the rock or limp off dizzy.
// Then the final boss: the sky darkens blood-red and Druddigon stomps in,
// glaring (Scary Face) or whetting its claws (Hone Claws). Each fight draws
// different moves: two of Druddigon's (Dragon Claw, Slash or Metal Claw,
// Crunch, Iron Head, Superpower, Dragon Tail, Fire Punch, Mega Punch, Dig,
// Outrage), each answered by one of Salamence's (Fire Blast, Hydro Pump,
// Earthquake, Flamethrower). Then Druddigon's strongest, one of its two
// 150-power moves, Giga Impact or Hyper Beam, knocks Salamence flat, but it
// must recharge: frozen, it takes Salamence's finisher, Double-Edge (recoil,
// and its Rough Skin, hurt Salamence too) or Outrage (Salamence reels,
// confused), and digs its way out of the fight. Salamence roars in triumph and
// flies off.
import { SP, STAGE_H, pix, rng, skin, type Anim, type Episode, type Face, type Skin } from './actor'
import { BOOM, CRACK, JET_BURN, JET_GROW, PUFF_OUT, WATER, energyOrb, explosion, fireBlast, fireball, flameJet, loop, puff, rock, scaled, seq, sky, still, sun, tinted, veil } from './fx'
import { A, STARS, Stage, clamp, lastOf, mouthOf, type Mon } from './kit'

// How much larger than its sprite each one is drawn.
const K: Record<string, number> = { druddigon: 1.2, salamence: 0.95, omastar: 1.15, kabutops: 1.2, armaldo: 1.2, cradily: 1.2, tyrantrum: 1, aerodactyl: 1 }
const AERO_ALT = 13 // Aerodactyl flies this high

// Skins built once per load.
const cache = new Map<string, Skin>()
const once = (key: string, make: () => Skin) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!)
const flashOf = (mon: string, color: string, op = 0.9) => once(`${mon}${color}${op}`, () => tinted(scaled(skin(mon), K[mon]!), color, op))

// ---- Effects ----------------------------------------------------------------

// Dragon Breath: the flame jet's heat map in dragon colours, teal to violet.
const DRAGON = { '0': '#ffffff', '1': '#e0fff8', '2': '#a8ffe8', '3': '#5fe8d0', '4': '#3fb8c8', '5': '#4a7ad8', '6': '#5a3fb0', s: '#8a7aa8', S: '#b8a8d8' }

// Slashes as strokes, each a glow under a bright core: frame 0 strikes (half
// length), 1 full, 2 fading. Each line is a curve [x1, y1, cx, cy, x2, y2].
const slashes = (w: number, h: number, lines: number[][], core: string, glow: string): Skin => {
  const frame = (g: number, op: number) =>
    lines
      .map(([x1, y1, cx, cy, x2, y2]) => {
        const ex = x1! + (x2! - x1!) * g
        const ey = y1! + (y2! - y1!) * g
        const qx = x1! + (cx! - x1!) * g
        const qy = y1! + (cy! - y1!) * g
        const d = `M${x1} ${y1}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`
        return `<g opacity="${op}"><path d="${d}" stroke="${glow}" stroke-opacity=".55" stroke-width="3.5" stroke-linecap="round"/><path d="${d}" stroke="${core}" stroke-width="1.4" stroke-linecap="round"/></g>`
      })
      .join('')
  return { w, h, art: [frame(0.5, 1), frame(1, 1), frame(1, 0.45)] }
}
const SLASH_ONCE = seq([0, 1, 1, 2], 3)
// Dragon Claw: three raking claw marks, glowing teal and violet.
const CLAW = slashes(20, 22, [[5, 2, 12, 10, 3, 20], [10, 2, 17, 10, 8, 20], [15, 2, 22, 10, 13, 20]], '#e8fff8', '#7a5aff')
// X-Scissor: two crossing blades of bug-green light.
const XSCISSOR = slashes(20, 20, [[2, 2, 10, 8, 18, 18], [18, 2, 10, 8, 2, 18]], '#f4ffd0', '#8fd11f')
// Slash: one long white arc.
const SLASH = slashes(20, 22, [[3, 3, 18, 8, 6, 20]], '#ffffff', '#7fd8ff')
// Dragon Tail: a great violet arc sweeping through.
const TAIL_ARC = slashes(30, 22, [[2, 18, 14, -2, 28, 14], [4, 20, 15, 2, 26, 17]], '#e8dcff', '#8a5aff')

// Crunch: dark jaws snapping shut: open, closing, shut (with a dark flash).
const CRUNCH: Skin = (() => {
  const jaw = (y: number, down: boolean) => {
    let d = ''
    for (let x = 1; x < 16; x += 3) d += down ? `M${x} ${y}l1.5 4l1.5 -4` : `M${x} ${y}l1.5 -4l1.5 4`
    return `<path d="M0 ${y}H17" stroke="#2a1a3a" stroke-width="2.5"/><path d="${d}" stroke="#ffffff" fill="#f4f0ff"/>`
  }
  const f = (gap: number, glow: boolean) =>
    (glow ? '<circle cx="8.5" cy="9" r="9" fill="#3a1a5a" fill-opacity=".45"/>' : '') + jaw(9 - gap, true) + jaw(9 + gap, false)
  return { w: 17, h: 18, art: [f(7, false), f(4, false), f(1, true)] }
})()

// Wind streaks off beating wings (they face right; flip for left).
const WIND: Skin = {
  w: 14,
  h: 9,
  art: [
    '<path d="M1 2Q7 0 13 2M3 7Q8 5 12 7" stroke="#ffffff" stroke-opacity=".6"/>',
    '<path d="M2 3Q7 1 12 3M1 8Q7 6 13 8" stroke="#ffffff" stroke-opacity=".45"/>',
  ],
}
// A roar: arcs rippling out (facing right), wider each frame.
const ROAR: Skin = {
  w: 18,
  h: 22,
  art: [4, 8, 12].map(
    r =>
      `<path d="M${(2 + r * 0.3).toFixed(1)} ${11 - r}Q${(2 + r * 1.3).toFixed(1)} 11 ${(2 + r * 0.3).toFixed(1)} ${11 + r}" stroke="#ffe2c0" stroke-opacity="${(1 - r / 16).toFixed(2)}" stroke-width="1.5"/>`,
  ),
}
const SPIKE: Skin = { w: 6, h: 3, art: [pix(['..x...', 'xxxxWW', '..x...'], { x: '#cfc4b0', W: '#ffffff' })] }
const ROCK = rock(31, '#e6c8ff')
const BIG_ROCK = scaled(rock(43, '#e6c8ff'), 1.6)
const DRAIN = energyOrb(1, '#b8ff8a', '#4caf50', '#e8ffd8', 3)
const DRACO = energyOrb(4, '#ffb04d', '#ff5a1f', '#ffe08a', 77, '#fff6e0')
// A meteor of Draco Meteor, falling down and to the right, its tail flickering.
const METEOR: Skin = {
  w: 18,
  h: 18,
  art: [0, 1].map(
    k =>
      `<path d="M${2 + k} ${2 + k}L13 13" stroke="#b45aff" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M${4 + k * 2} ${4 + k * 2}L13 13" stroke="#ff7a1f" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M${8 - k} ${8 - k}L13 13" stroke="#ffd23f" stroke-width="2"/>` +
      '<circle cx="13.5" cy="13.5" r="3" fill="#ffb04d"/><circle cx="13.5" cy="13.5" r="1.6" fill="#ffffff"/>',
  ),
}
// Hyper Beam's heat map: white core to deep gold.
const HYPER = { '0': '#ffffff', '1': '#fffbe0', '2': '#fff0a0', '3': '#ffd84d', '4': '#ffb020', '5': '#e07a10', '6': '#a04a10', s: '#fff4c0', S: '#ffe080' }
// Metal Claw: two hard steel-white rakes.
const METAL = slashes(20, 22, [[4, 3, 12, 9, 4, 19], [11, 3, 19, 9, 11, 19]], '#ffffff', '#9fb0c8')
// Giga Impact: a streak of gold-white force, travelling right.
const RAGE_GOLD: Skin = {
  w: 30,
  h: 6,
  art: [
    '<path d="M1 3H29" stroke="#fffbe0" stroke-opacity=".8"/><path d="M6 1H20M10 5H26" stroke="#ffc84a" stroke-opacity=".6"/>',
    '<path d="M3 3H27" stroke="#fffbe0" stroke-opacity=".65"/><path d="M2 1H16M12 5H29" stroke="#ffc84a" stroke-opacity=".5"/>',
  ],
}
// Stat changes: an arrow up (red) or down (blue).
const arrow = (up: boolean, color: string): Skin => {
  const rows = ['..x..', '.xxx.', 'xxxxx', '.xxx.', '.xxx.']
  return { w: 5, h: 5, art: [pix(up ? rows : [...rows].reverse(), { x: color })] }
}
const STAT_UP = arrow(true, '#ff6a4a')
const STAT_DOWN = arrow(false, '#6aa8ff')
// Fire Blast: the fireball, and the five-armed blaze it bursts into.
const FIRE_BALL = fireball(5, 16, 61)
const BLAST = fireBlast(7)
const EXP_S = explosion(5, 3)
const EXP_M = explosion(9, 5)
const EXP_L = explosion(15, 9)
// Mega Punch: a white-gold burst.
const BANG_M = explosion(9, 17, HYPER)
const SPLASH = explosion(6, 7, WATER)
const SPRAY = puff(3, '#a8e4ff', 9)
const DUST = puff(6, '#a08060', 5)
const SMOKE = puff(5, '#4a4048', 13)
const SHARD: Skin = { w: 2, h: 2, art: [pix(['dm', 'md'], { d: '#5b3e2e', m: '#9a6a4a' })] }
const GLINT: Skin = {
  w: 5,
  h: 5,
  art: [pix(['..X..', '.XWX.', 'XWWWX', '.XWX.', '..X..'], { X: '#ffcf6a', W: '#ffffff' }), pix(['.....', '..X..', '.XWX.', '..X..', '.....'], { X: '#ffcf6a', W: '#ffffff' })],
}

// ---- The canyon ---------------------------------------------------------------

// The canyon walls: higher toward both ends, banded in strata, with fossils
// (ammonite spirals, bones, a fish) and amber set in the rock; cycads and
// ferns along the floor and a dig site's stakes and string. Frame 0 is it
// faint (fading in or out), 1 at full strength.
const canyon = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  const ridge: number[] = []
  for (let x = 0; x <= w + 12; x += 12) {
    const edge = Math.abs(x - w / 2) / (w / 2)
    ridge.push(STAGE_H - (12 + 24 * edge * edge + rand() * 6))
  }
  const band = (off: number) => {
    let d = `M0 ${STAGE_H}`
    ridge.forEach((y, i) => (d += `L${i * 12} ${Math.round(y + off)}L${i * 12 + 8} ${Math.round(y + off)}`))
    return `${d}L${w} ${STAGE_H}Z`
  }
  const colors = ['#7a4a3a', '#9a5f42', '#b4784e', '#8a5240', '#6a3e32']
  let rocks = colors.map((c, i) => `<path d="${band(i * 4)}" fill="${c}"/>`).join('')
  // Fossils and amber, only where the wall stands tall enough to hold them.
  const AMMONITE = ['.XXX.', 'X...X', 'X.X.X', 'X..XX', '.XX..']
  const BONE = ['X.....X', '.XXXXX.', 'X.....X']
  const FISH = ['..X.X.X..', 'XXXXXXXXX', '..X.X.X..']
  for (let x = 10; x < w - 12; x += 26 + rand() * 30) {
    const y = ridge[Math.round(x / 12)]! + 4 + rand() * 6
    if (y > STAGE_H - 9) continue
    const r = rand()
    const kind = r < 0.4 ? AMMONITE : r < 0.7 ? BONE : r < 0.85 ? FISH : null
    rocks += kind
      ? `<g transform="translate(${Math.round(x)} ${Math.round(y)})">${pix(kind, { X: '#e8d8b0' })}</g>`
      : `<ellipse cx="${Math.round(x)}" cy="${Math.round(y)}" rx="2.5" ry="2" fill="#ff9a1f"/><rect x="${Math.round(x) - 1}" y="${Math.round(y) - 1}" width="1" height="1" fill="#ffe8a0"/>`
  }
  let body = `<g opacity=".5">${rocks}</g><rect y="${STAGE_H - 2}" width="${w}" height="2" fill="#4a3022"/>`
  // Cycads and ferns.
  const CYCAD = ['X.X.X.X', '.XXXXX.', 'XX.T.XX', '...T...', '...T...', '..TTT..']
  const FERN = ['X...X', '.X.X.', 'X.X.X', '.XXX.', '..X..']
  for (let x = 4; x < w - 8; x += 40 + rand() * 70) {
    const art = rand() < 0.5 ? CYCAD : FERN
    body += `<g transform="translate(${Math.round(x)} ${STAGE_H - 2 - art.length})">${pix(art, { X: '#4f8a3a', T: '#6a4a2a' })}</g>`
  }
  // A dig site: two stakes and a sagging string.
  const dx = Math.round(w * (0.12 + rand() * 0.1))
  body += `<path d="M${dx} ${STAGE_H - 8}v6M${dx + 22} ${STAGE_H - 8}v6" stroke="#c8a070"/><path d="M${dx} ${STAGE_H - 7}Q${dx + 11} ${STAGE_H - 5} ${dx + 22} ${STAGE_H - 7}" stroke="#e8e0c8" stroke-opacity=".8"/>`
  return { w, h: STAGE_H, art: [`<g opacity=".5">${body}</g>`, body] }
}

// A volcano far off, its crater glowing.
const VOLCANO: Skin = {
  w: 60,
  h: 26,
  art: [
    '<path d="M0 26L22 4H38L60 26Z" fill="#3a2430" fill-opacity=".75"/><path d="M22 4H38L35 8H25Z" fill="#ff6a1f" fill-opacity=".8"/><ellipse cx="30" cy="4" rx="10" ry="3" fill="#ff8a2a" fill-opacity=".3"/>',
  ],
}

export const ancientBattle = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const gap = clamp(W * 0.36, 120, 260)
  const edge = W * 0.08
  let seed = Math.floor(rand() * 1e6)

  // ---- The backdrop -------------------------------------------------------------

  const dusk = st.add(sky(W, '#1c0f33', '#e8743f', 0.32), 0)
  dusk.once(seq([0, 1, 2, 3], 12))
  const salSide: Face = rand() < 0.5 ? 1 : -1
  // The volcano sits behind the ancients' side, the low sun behind Salamence's.
  const vx = mid - salSide * W * st.between(0.22, 0.32)
  const sunA = st.add(sun(9, '#ffb36a'), mid + salSide * W * 0.32 - 18, 14)
  sunA.once(seq([0, 1, 2, 3], 12))
  const volcano = st.add(VOLCANO, vx - 30, 10)
  volcano.showAt(0.5, 0)
  const walls = st.add(canyon(W, seed++), 0, 0)
  walls.once(seq([0, 1], 18))
  // The blood-red gloom Druddigon brings, ready behind everyone.
  const storm = st.add(veil(W, '#2a0610', 0.4), 0)

  // ---- The cast -----------------------------------------------------------------

  const sMark = mid + salSide * (gap / 2)
  const fMark = mid - salSide * (gap / 2)
  const bMark = clamp(mid - salSide * (gap / 2 + clamp(W * 0.12, 44, 75)), W * 0.14, W * 0.86)
  // Aerodactyl hovers further back still, clear of Tyrantrum's bulk.
  const aMark = clamp(mid - salSide * (gap / 2 + clamp(W * 0.14, 50, 90)), W * 0.12, W * 0.88)
  const sFace = (-salSide) as Face
  const fFace = salSide
  // Druddigon waits off its edge; added first so Salamence stands in front.
  const D = st.big('druddigon', K.druddigon!, (-salSide) as Face, 0)
  const S = st.big('salamence', K.salamence!, salSide, 0)
  // The ancients wait under the rock (below the strip) until they wake.
  const under = (name: string, cx: number) => {
    const m = st.big(name, K[name]!, { x: cx - (SP[name]!.w * K[name]!) / 2 }, -60)
    m.turnTo(fFace)
    return m
  }
  const kabutops = under('kabutops', fMark)
  const omastar = under('omastar', bMark)
  const armaldo = under('armaldo', fMark)
  const cradily = under('cradily', bMark)
  const tyrantrum = under('tyrantrum', fMark)
  const aero = st.big('aerodactyl', K.aerodactyl!, (-salSide) as Face, AERO_ALT + 6)

  const isAero = (m: Mon) => m.mon === 'aerodactyl'
  const idleA = (m: Mon) => A(m, isAero(m) ? 'walk' : 'idle')
  const frame0 = (m: Mon) => SP[m.mon]!.anim[isAero(m) ? 'walk' : 'idle']![0]!
  const pose = (f: number): Anim => ({ seq: [f], ticks: [60] })
  const pose0 = (m: Mon) => pose(frame0(m))
  const hurtPose = (m: Mon) => (SP[m.mon]!.anim.hurt ? pose(SP[m.mon]!.anim.hurt![0]!) : pose0(m))
  const front = (m: Mon) => m.cx + m.face * (m.body + 1)
  // Where `m`'s mouth is on frame `f`: by default the end of its shoot, the
  // pose a breath or a beam is held in.
  const mouth = (m: Mon, f = lastOf(m, 'shoot')) => mouthOf(m, f)
  // Just in front of the mouth on its roaring (charge) pose: where a roar's rings start.
  const roarFrom = (m: Mon, f = lastOf(m, 'charge')) => {
    const p = mouth(m, f)
    return [p.x + m.face * 9, p.alt] as const
  }
  const chest = (m: Mon) => m.alt + m.head * 0.5
  const room = (m: Mon, dir: Face) => Math.max(0, dir === 1 ? W - edge - (m.cx + m.body) : m.cx - m.body - edge)
  const settle = (...cast: Mon[]) => {
    const t = Math.max(...cast.map(m => m.at))
    for (const m of cast) if (m.at < t) m.hold(idleA(m), t - m.at)
    return t
  }
  const home = (m: Mon, cx: number, face: Face) => {
    if (Math.abs(m.cx - cx) > 4) m.moveTo(cx - m.w / 2, 90, A(m, 'walk'), 1.4, 0, face)
    m.turnTo(face)
  }
  // Salamence in the air: stretched out in a glide.
  const flyA = () => A(S, 'fly')
  // Legs that keep pace: the walk cycle quickens with the speed it goes.
  const pace = (speed: number, per: number) => clamp(speed / per, 1, 3.5)
  // Salamence moves to centre `cx`, still facing the foe: it walks, or at a
  // dash glides in low and lands on its feet.
  const swoop = (cx: number, speed: number) => {
    if (speed < 220) {
      if (S.alt > 0) S.glide(S.x, 0, 0.2, flyA())
      S.moveTo(cx - S.w / 2, speed, A(S, 'walk'), pace(speed, 60), 0, sFace)
      return
    }
    if (S.alt < 3) S.glide(S.x, 4, 0.12, flyA())
    S.moveTo(cx - S.w / 2, speed, flyA(), 1, 0, sFace)
    S.glide(S.x, 0, 0.12, flyA())
  }
  // The same at a height, wings beating all the way.
  const swoopAir = (cx: number, alt: number) => {
    S.glide(S.x, alt, 0.1, flyA())
    S.moveTo(cx - S.w / 2, 220, flyA(), 1, 0, sFace)
  }
  const sHome = () => {
    if (S.alt > 0) S.glide(S.x, 0, 0.3, flyA())
    if (Math.abs(S.cx - sMark) > 4) swoop(sMark, 110)
    S.turnTo(sFace)
  }
  // Where `m`'s centre is at `t`, from its recorded moves.
  const cxAt = (m: Mon, t: number) => {
    const k = m.moves
    let i = 0
    while (i + 1 < k.length && k[i + 1]!.t <= t) i++
    const p = k[i]!
    const q = k[i + 1]
    const x = !q || q.t <= p.t ? p.v[0] : p.v[0] + ((q.v[0] - p.v[0]) * (t - p.t)) / (q.t - p.t)
    return x + m.w / 2
  }

  // ---- Effect helpers -------------------------------------------------------

  const boom = (s: Skin, cx: number, alt: number, at: number) => {
    const p = st.add(s, cx - s.w / 2, Math.max(-s.h * 0.25, alt - s.h / 2))
    p.waitUntil(at)
    p.once(BOOM)
    p.hide()
  }
  // A one-shot effect centred at (cx, alt), facing `face`; resolves when it ends.
  const fx = (s: Skin, cx: number, alt: number, at: number, face: Face, a: Anim = SLASH_ONCE) => {
    const p = st.add(s, cx - s.w / 2, Math.max(0, alt - s.h / 2))
    p.turnTo(face)
    p.waitUntil(at)
    p.once(a)
    p.hide()
    return p.at
  }
  const dust = (cx: number, at: number, n = 1) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(DUST, cx - DUST.w / 2 + st.between(-8, 8), 0)
      p.waitUntil(at + i * 0.12)
      p.glide(p.x + st.between(-4, 4), 4, 0.7, PUFF_OUT)
      p.hide()
    }
  }
  const smoke = (cx: number, alt: number, at: number) => {
    const p = st.add(SMOKE, cx - SMOKE.w / 2, alt)
    p.waitUntil(at)
    p.glide(p.x, alt + 8, 0.9, PUFF_OUT)
    p.hide()
  }
  // A projectile from centre (x, alt) to (toX, toAlt), arcing `lift` px up; resolves to its arrival.
  const shot = (s: Skin, x: number, alt: number, toX: number, toAlt: number, at: number, speed: number, a: Anim, face: Face, lift = 0) => {
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.turnTo(face)
    p.waitUntil(at)
    const secs = Math.hypot(toX - x, toAlt - alt) / speed
    if (lift) {
      p.glide((x + toX) / 2 - s.w / 2, Math.max(alt, toAlt) + lift - s.h / 2, secs / 2, a)
      p.glide(toX - s.w / 2, toAlt - s.h / 2, secs / 2, a)
    } else p.glide(toX - s.w / 2, toAlt - s.h / 2, secs, a)
    p.hide()
    return p.at
  }
  // A jet (flame, water, dragon breath) from (mx, ma) the way `face` looks, `len` long.
  // `tilt` turns it that many degrees downward about the mouth.
  const jet = (mx: number, ma: number, face: Face, len: number, at: number, secs: number, pal?: Record<string, string>, h = 14, tilt = 0) => {
    const J = flameJet(len, h, 0, seed++, pal)
    const sk = tilt ? { ...J.skin, art: J.skin.art.map(a => `<g transform="rotate(${tilt.toFixed(1)} ${J.ox} ${J.oy})">${a}</g>`) } : J.skin
    const p = st.add(sk, face === 1 ? mx - J.ox : mx - (J.skin.w - J.ox), ma - (J.skin.h - J.oy))
    p.turnTo(face)
    p.waitUntil(at)
    p.once(JET_GROW)
    p.hold(JET_BURN, secs)
    p.hide()
    return at + 0.15
  }
  // Struck at `at`: a flash (white unless `color`) and the hurt pose, then a shove `dir`-wards.
  const flinch = (m: Mon, at: number, push: number, dir: Face, color = '#ffffff', flashes = 2) => {
    if (m.at < at) m.hold(recharging && m === D ? pose0(m) : idleA(m), at - m.at)
    const ov = st.add(flashOf(m.mon, color), m.x, m.alt)
    ov.turnTo(m.face)
    for (let k = 0; k < flashes; k++) {
      ov.showAt(at + k * 0.12, frame0(m))
      ov.showAt(at + k * 0.12 + 0.06, -1)
    }
    ov.waitUntil(at + flashes * 0.12)
    m.hold(hurtPose(m), 0.3)
    if (push && room(m, dir) > 0) m.moveTo(m.x + dir * Math.min(push, room(m, dir)), 130, hurtPose(m), 1, 0, m.face)
    m.hold(hurtPose(m), 0.15)
  }
  // Salamence dodges: it hops clear, up and a step back, and lands.
  const evade = (at: number) => {
    if (S.at < at - 0.3) S.hold(idleA(S), at - 0.3 - S.at)
    const t = S.at
    dust(S.cx, t)
    S.leap(A(S, 'hop'), 18, 0.62, S.x - sFace * Math.min(10, room(S, (-sFace) as Face)))
    fx(WIND, S.cx + sFace * S.body, 6, t + 0.1, sFace, seq([0, 1], 4))
    dust(S.cx, S.at)
  }
  // Dizzy stars round `m`'s head, kept inside the strip.
  const dizzy = (m: Mon, at: number, secs: number) => {
    const p = st.add(STARS, m.cx - STARS.w / 2, Math.min(m.alt + m.head - 3, STAGE_H - STARS.h))
    p.waitUntil(at)
    p.hold(loop(4, 6), secs)
    p.hide()
  }
  // Beaten: dizzy a moment, then back into the rock in a cloud of dust.
  const burrow = (m: Mon) => {
    dizzy(m, m.at, 1.2)
    m.hold(hurtPose(m), 1.2)
    dust(m.cx, m.at, 3)
    m.glide(m.x, -m.skin.h - 2, 0.6, hurtPose(m))
    m.hide()
  }
  // Beaten: dizzy, then limping off (hop, hop) toward its own edge.
  const limpOff = (m: Mon) => {
    dizzy(m, m.at, 1.4)
    m.hold(hurtPose(m), 1.4)
    const away = (-salSide) as Face
    m.turnTo(away)
    while (away === 1 ? m.x < W + 4 : m.x + m.w > -4) m.hop(A(m, 'walk'), 2, 0.4, m.x + away * 16)
    m.hide()
  }
  // An ancient wakes: its fossil glints, dust bursts, and it climbs out of the rock.
  const wake = (m: Mon, at: number) => {
    const g = st.add(GLINT, m.cx - 2, 3)
    g.waitUntil(at)
    g.hold(loop(2, 5), 0.8)
    g.hide()
    dust(m.cx, at + 0.6, 3)
    m.waitUntil(at + 0.7)
    m.glide(m.x, 0, 0.7, A(m, 'idle'))
    m.hop(A(m, 'idle'), 3)
    m.hold(A(m, 'idle'), 0.4)
  }
  // The canyon shudders: the walls jolt side to side.
  const quake = (at: number, secs: number) => {
    walls.hold(seq([1], 60), Math.max(0, at - walls.at))
    for (let t = 0, i = 0; t < secs; t += 0.06, i++) walls.glide(i % 2 ? 0 : i % 4 < 2 ? 2 : -2, 0, 0.06, seq([1], 60))
    walls.glide(0, 0, 0.05, seq([1], 60))
  }
  const flash = (at: number, op = 0.5) => {
    const v = st.add(veil(W, '#fff4e0', op, 2), 0)
    v.waitUntil(at)
    v.once(seq([1, 0], 4))
    v.hide()
  }
  // Rears back and thrusts its head forward (its whole shoot), holding the last
  // frame: the one its mouth was measured on, so the breath starts right there.
  const mouthOpen = (m: Mon) => {
    const sh = A(m, 'shoot')
    m.once(sh)
    return pose(sh.seq[sh.seq.length - 1]!)
  }

  // ---- Salamence's moves ------------------------------------------------------

  // Dragon Claw: a lunge, two raking slashes of glowing claws.
  const dragonClaw = (X: Mon) => {
    const back = S.cx
    swoop(X.cx - sFace * (X.body + S.body * 0.7), 230)
    S.once(A(S, 'attack'), 1.3)
    const t = S.at - 0.25
    fx(CLAW, X.cx - sFace * X.body * 0.3, chest(X), t, sFace)
    fx(CLAW, X.cx, chest(X) + 3, t + 0.15, (-sFace) as Face)
    flinch(X, t, 16, sFace, '#c8b8ff', 3)
    swoop(back, 150)
  }
  // Flamethrower (or Dragon Breath, with `pal`): a stream across the gap,
  // through every foe in line.
  const flamethrower = (Xs: Mon[], pal?: Record<string, string>) => {
    const hold = mouthOpen(S)
    const at = S.at
    const far = Xs.reduce((a, b) => (Math.abs(b.cx - S.cx) > Math.abs(a.cx - S.cx) ? b : a))
    const len = Math.abs(far.cx - mouth(S).x) + 6
    const secs = 1.1
    const reach = jet(mouth(S).x, mouth(S).alt, sFace, len, at, secs, pal, 14)
    S.hold(hold, secs + 0.15)
    for (const X of Xs) {
      const arrive = reach + (Math.abs(X.cx - front(S)) / len) * 0.15
      if (X.at < arrive) X.hold(idleA(X), arrive - X.at)
      const ov = st.add(flashOf(X.mon, pal ? '#8affe0' : '#ff8a2a', 0.75), X.x, X.alt)
      ov.turnTo(X.face)
      for (let t = arrive, i = 0; t < arrive + secs - 0.1; t += 0.08, i++) ov.showAt(t, i % 2 ? -1 : frame0(X))
      ov.showAt(arrive + secs - 0.1, -1)
      ov.waitUntil(arrive + secs)
      X.hold(hurtPose(X), secs)
      if (room(X, sFace) > 0) X.moveTo(X.x + sFace * Math.min(14, room(X, sFace)), 60, hurtPose(X), 1, 0, X.face)
      smoke(X.cx, chest(X), X.at - 0.2)
    }
    S.hold(idleA(S), 0.3)
  }
  // Crunch: in close, dark jaws snap shut on the foe.
  const crunch = (X: Mon) => {
    const back = S.cx
    swoop(X.cx - sFace * (X.body + S.body * 0.6), 230)
    S.once(A(S, 'attack'), 1.2)
    const t = S.at - 0.3
    fx(CRUNCH, X.cx - sFace * X.body * 0.2, chest(X) + 2, t - 0.1, sFace, seq([0, 1, 2, 2], 4))
    flinch(X, t + 0.1, 20, sFace, '#6a3a9a', 3)
    st.spark(X.cx, chest(X), t + 0.1, true)
    swoop(back, 150)
  }
  // Dragon Tail: a spin and a sweep of the tail that hurls the foe back.
  const dragonTail = (X: Mon) => {
    const back = S.cx
    swoop(X.cx - sFace * (X.body + S.body * 0.5), 230)
    S.once(A(S, 'attack'), 1.4)
    const t = S.at - 0.25
    fx(TAIL_ARC, X.cx - sFace * X.body * 0.4, chest(X), t, sFace)
    flinch(X, t, 32, sFace, '#c8b8ff', 3)
    dust(X.cx, X.at - 0.2)
    swoop(back, 150)
  }
  // Fly: up and out of sight over the top of the strip, then down on the foe.
  const fly = (X: Mon) => {
    S.hold(A(S, 'charge'), 0.4)
    dust(S.cx, S.at, 2)
    fx(WIND, S.cx - 8, 4, S.at, sFace, seq([0, 1, 0, 1], 4))
    fx(WIND, S.cx + 8, 8, S.at + 0.1, (-sFace) as Face, seq([0, 1, 0, 1], 4))
    S.glide(S.x, STAGE_H + 6, 0.5, flyA())
    S.hold(flyA(), 0.7)
    const contact = X.cx - sFace * (X.body * 0.6)
    S.teleport(contact - S.w / 2 - sFace * 30, STAGE_H + 6)
    S.glide(contact - S.w / 2, Math.max(0, X.alt), 0.3, flyA())
    const t = S.at
    boom(EXP_M, X.cx, chest(X), t)
    st.spark(X.cx, chest(X) + 4, t, true)
    dust(X.cx, t, 2)
    flinch(X, t, 24, sFace, '#ffffff', 3)
    S.leap(A(S, 'hop'), 12, 0.5, S.x - sFace * 30)
    sHome()
  }

  // ---- The ancients' moves ------------------------------------------------------

  // Aqua Jet: a dash wrapped in spray, then a Slash.
  const aquaJet = (X: Mon, hit: boolean) => {
    const back = X.cx
    const dir = fFace
    const contact = S.cx - dir * (S.body + X.body * 0.6)
    const t0 = X.at
    X.moveTo((hit ? contact : contact - dir * 14) - X.w / 2, 280, A(X, 'walk'), 3, 0, dir)
    for (let t = t0; t < X.at; t += 0.08) {
      const p = st.add(SPRAY, cxAt(X, t) - SPRAY.w / 2, 3)
      p.waitUntil(t)
      p.glide(p.x, 6, 0.35, PUFF_OUT)
      p.hide()
    }
    X.once(A(X, 'slash'))
    const t = X.at - 0.2
    if (hit) {
      boom(SPLASH, S.cx - dir * S.body * 0.4, chest(S), t)
      fx(SLASH, S.cx - dir * S.body * 0.3, chest(S), t, dir)
      flinch(S, t, 12, dir)
    } else evade(t)
    X.moveTo(back - X.w / 2, 150, A(X, 'walk'), 1.6, 0, dir)
    X.turnTo(fFace)
  }
  // Slash or X-Scissor: walk in and cut.
  const cut = (X: Mon, hit: boolean, s: Skin) => {
    const back = X.cx
    const dir = fFace
    X.moveTo(S.cx - dir * (S.body + X.body * 0.5) - X.w / 2, 200, A(X, 'walk'), 2.4, 0, dir)
    X.once(A(X, 'slash'))
    const t = X.at - 0.25
    if (hit) {
      fx(s, S.cx - dir * S.body * 0.2, chest(S), t, dir)
      flinch(S, t, 14, dir)
    } else evade(t - 0.2)
    X.moveTo(back - X.w / 2, 140, A(X, 'walk'), 1.6, 0, dir)
    X.turnTo(fFace)
  }
  // Hydro Pump: a roaring jet of water.
  const hydroPump = (X: Mon, hit: boolean) => {
    const sh = A(X, 'shoot')
    X.once(sh)
    const at = X.at - 0.1
    const len = Math.abs(S.cx - mouth(X).x) + (hit ? 0 : 30)
    const reach = jet(mouth(X).x, mouth(X).alt, fFace, len, at, 0.9, WATER, 12)
    X.hold(pose(sh.seq[sh.seq.length - 1]!), 1)
    if (hit) {
      boom(SPLASH, S.cx - fFace * S.body * 0.3, mouth(X).alt, reach + 0.2)
      flinch(S, reach + 0.1, 20, fFace, '#a8e4ff', 3)
    } else evade(reach)
  }
  // Spike Cannon: a volley of spikes.
  const spikeCannon = (X: Mon, hit: boolean) => {
    X.once(A(X, 'shoot'))
    const at = X.at - 0.2
    let land = Infinity
    for (let i = 0; i < 5; i++) {
      const ta = chest(S) + st.between(-5, 6)
      const tx = hit ? S.cx - fFace * S.body * 0.3 : S.cx + fFace * W
      land = Math.min(land, shot(SPIKE, mouth(X).x, mouth(X).alt, tx, ta, at + i * 0.09, 260, still, fFace))
    }
    if (hit) {
      for (let i = 0; i < 3; i++) st.spark(S.cx - fFace * S.body * 0.3, chest(S) + st.between(-4, 4), land + i * 0.09)
      flinch(S, land, 10, fFace, '#ffffff', 3)
    } else evade(land - 0.1)
  }
  // Rock Blast: rocks lobbed one after another.
  const rockBlast = (X: Mon, hit: boolean) => {
    X.once(A(X, 'shoot'))
    const at = X.at - 0.2
    let land = Infinity
    for (let i = 0; i < 3; i++) {
      const tx = hit ? S.cx + st.between(-6, 6) : S.cx + fFace * 40
      const t = shot(ROCK, mouth(X).x, mouth(X).alt, tx, hit ? chest(S) : 0, at + i * 0.22, 170, still, fFace, 12)
      boom(EXP_S, tx, hit ? chest(S) : 2, t)
      land = Math.min(land, t)
    }
    if (hit) flinch(S, land, 14, fFace, '#ffffff', 3)
    else evade(land - 0.1)
  }
  // Ancient Power: rocks rise glowing round it, circle, and are hurled.
  const ancientPower = (X: Mon, hit: boolean) => {
    X.hold(A(X, 'special'), 1.4)
    const t0 = X.at - 1.4
    let land = Infinity
    for (let i = 0; i < 4; i++) {
      const r = st.add(ROCK, X.cx - 3, 0)
      r.waitUntil(t0 + i * 0.08)
      const ph = (i / 4) * Math.PI * 2
      for (let k = 1; k <= 6; k++) {
        const a = ph + k * 0.9
        r.glide(X.cx + Math.cos(a) * (X.body + 8) - 3, clamp(chest(X) + Math.sin(a) * 9, 0, 40), 0.17, seq([1], 60))
      }
      const tx = hit ? S.cx + st.between(-6, 6) : S.cx + fFace * 50
      const ta = hit ? chest(S) + st.between(-4, 4) : 0
      r.glide(tx - 3, ta, Math.abs(tx - r.x) / 220, seq([1], 60))
      r.hide()
      boom(EXP_S, tx, ta + 3, r.at)
      land = Math.min(land, r.at)
    }
    X.hold(idleA(X), 0.3)
    if (hit) flinch(S, land, 16, fFace, '#e6c8ff', 3)
    else evade(land - 0.1)
  }
  // Giga Drain: green orbs sapped from Salamence back into Cradily.
  const gigaDrain = (X: Mon) => {
    X.hold(A(X, 'special'), 1.5)
    const at = X.at - 1.4
    if (S.at < at) S.hold(idleA(S), at - S.at)
    const ov = st.add(flashOf('salamence', '#7fdc5a', 0.65), S.x, S.alt)
    ov.turnTo(S.face)
    for (let t = at, i = 0; t < at + 1.2; t += 0.1, i++) ov.showAt(t, i % 2 ? -1 : frame0(S))
    ov.showAt(at + 1.2, -1)
    ov.waitUntil(at + 1.2)
    S.hold(hurtPose(S), 1.2)
    for (let i = 0; i < 4; i++) {
      const o = st.add(DRAIN, S.cx - DRAIN.w / 2, chest(S))
      o.waitUntil(at + i * 0.25)
      o.glide((S.cx + X.cx) / 2 - DRAIN.w / 2, chest(S) + 10, 0.3, loop(3, 4))
      o.glide(X.cx - DRAIN.w / 2, chest(X), 0.3, loop(3, 4))
      o.hide()
    }
  }
  // Head Smash: a lowered-head charge that cracks the ground; the recoil stings it too.
  const headSmash = (X: Mon, hit: boolean) => {
    const back = X.cx
    const dir = fFace
    X.hold(pose(A(X, 'attack').seq[0]!), 0.5)
    const t0 = X.at
    X.moveTo(S.cx - dir * (S.body + X.body * 0.5) - X.w / 2 - (hit ? 0 : dir * 12), 260, A(X, 'walk'), 3, 0, dir)
    for (let t = t0; t < X.at; t += 0.15) dust(cxAt(X, t), t)
    X.once(A(X, 'attack'), 1.3)
    const t = X.at - 0.25
    const crack = st.add(CRACK, S.cx - dir * S.body - CRACK.w / 2, 0)
    crack.waitUntil(t)
    crack.once(seq([0, 1, 2], 4))
    crack.hold(seq([2], 60), 2)
    crack.hide()
    quake(t, 0.4)
    if (hit) {
      boom(EXP_M, S.cx - dir * S.body * 0.4, chest(S), t)
      flinch(S, t, 30, dir, '#ffffff', 3)
      dust(S.cx, S.at, 2)
    } else evade(t - 0.2)
    flinch(X, t + 0.15, 0, dir, '#ffffff', 1)
    X.moveTo(back - X.w / 2, 120, A(X, 'walk'), 1.4, 0, dir)
    X.turnTo(fFace)
  }
  // Rock Slide: boulders crash down from above onto Salamence.
  const rockSlide = (X: Mon, hit: boolean) => {
    X.once(A(X, 'shoot'))
    const at = X.at - 0.1
    let land = Infinity
    for (let i = 0; i < 4; i++) {
      const tx = S.cx + (hit ? st.between(-14, 14) : salSide * st.between(28, 44))
      const r = st.add(BIG_ROCK, tx - BIG_ROCK.w / 2 - 10 * fFace, STAGE_H + 2)
      r.waitUntil(at + i * 0.18)
      const ta = hit ? Math.max(0, chest(S) - 4) : 0
      r.glide(tx - BIG_ROCK.w / 2, ta, 0.4, still)
      r.hide()
      boom(EXP_S, tx, ta + 4, r.at)
      for (let k = 0; k < 2; k++) {
        const s = st.add(SHARD, tx, ta + 3)
        s.waitUntil(r.at)
        const dx = st.between(-16, 16)
        s.glide(tx + dx * 0.5, ta + st.between(6, 12), 0.18, still)
        s.glide(tx + dx, 0, 0.3, still)
        s.hide()
      }
      land = Math.min(land, r.at)
    }
    if (hit) flinch(S, land, 12, fFace, '#ffffff', 4)
    else evade(land - 0.15)
  }
  // Sky Attack: Aerodactyl glows, gathering power, then dives through Salamence.
  const skyAttack = (X: Mon, hit: boolean) => {
    const glow = st.add(flashOf('aerodactyl', '#ffe0ff', 0.7), X.x, X.alt)
    glow.turnTo(X.face)
    const at = X.at
    for (let t = at, i = 0; t < at + 1; t += 0.08, i++) glow.showAt(t, i % 2 ? -1 : frame0(X))
    glow.showAt(at + 1, -1)
    glow.waitUntil(at + 1)
    X.hold(pose0(X), 1)
    const from = X.x
    const contact = S.cx - fFace * S.body * 0.3
    X.glide(contact - X.w / 2, hit ? Math.max(0, chest(S) - 14) : 20, 0.3, A(X, 'strike'))
    const t = X.at
    if (hit) {
      boom(EXP_M, S.cx, chest(S), t)
      flinch(S, t, 22, fFace, '#ffe0ff', 3)
    } else evade(t - 0.3)
    X.glide(clamp(contact + fFace * 40, edge, W - edge) - X.w / 2, AERO_ALT + 8, 0.35, idleA(X))
    X.turnTo((-fFace) as Face)
    X.glide(from, AERO_ALT, 0.6, idleA(X))
    X.turnTo(fFace)
  }

  // ---- Draco Meteor -------------------------------------------------------------

  // An orb fired skyward bursts, and meteors rain down on the foes, the canyon shaking.
  const dracoMeteor = (Xs: Mon[]) => {
    S.hold(A(S, 'charge'), 1)
    const hold = mouthOpen(S)
    const at = S.at
    const orb = st.add(DRACO, S.cx + sFace * S.body * 0.4 - DRACO.w / 2, S.head)
    orb.waitUntil(at)
    orb.glide(orb.x + sFace * 10, STAGE_H + 4, 0.5, loop(3, 3))
    orb.hide()
    S.hold(hold, 0.6)
    const rain = at + 0.9
    flash(rain, 0.45)
    let first = Infinity
    const n = 9
    for (let i = 0; i < n; i++) {
      const target = Xs[i % Xs.length]!
      const tx = target.cx + st.between(-22, 22)
      const ta = i % 3 === 0 ? chest(target) : 0
      const m = st.add(METEOR, tx - METEOR.w / 2 - sFace * 30, STAGE_H + 2)
      m.turnTo(sFace)
      m.waitUntil(rain + i * 0.17)
      m.glide(tx - METEOR.w / 2, Math.max(0, ta - 8), 0.38, loop(2, 3))
      m.hide()
      boom(i % 3 === 0 ? EXP_M : EXP_S, tx, ta + 3, m.at)
      first = Math.min(first, m.at)
    }
    const last = rain + n * 0.17 + 0.3
    quake(first, last - first)
    boom(EXP_L, (Xs[0]!.cx + Xs[Xs.length - 1]!.cx) / 2, 10, last)
    flash(last, 0.35)
    for (const X of Xs) {
      flinch(X, first + 0.05, 0, sFace, '#ff9a4a', 6)
      X.hold(hurtPose(X), Math.max(0, last + 0.3 - X.at))
      smoke(X.cx, chest(X), X.at - 0.3)
    }
    S.hold(idleA(S), Math.max(0, Math.max(...Xs.map(x => x.at)) - S.at))
  }

  // ---- The final boss: Druddigon ---------------------------------------------

  const dMark = clamp(fMark, edge + D.w / 2, W - edge - D.w / 2)
  const dGo = (cx: number, speed = 150) => D.moveTo(cx - D.w / 2, speed, A(D, 'walk'), pace(speed, 55), 0, fFace)
  const dHome = () => {
    if (Math.abs(D.cx - dMark) > 3) dGo(dMark, 110)
    D.turnTo(fFace)
  }
  // Druddigon's jump, whole or its rising and falling halves.
  const part = (a: Anim, from: number, to?: number): Anim => ({
    seq: a.seq.slice(from, to),
    ticks: a.seq.slice(from, to).map((_, i) => a.ticks[(i + from) % a.ticks.length]!),
  })
  const jumpA = () => A(D, 'jump')
  const upA = () => part(jumpA(), 0, 5)
  const downA = () => part(jumpA(), 5)
  // A bound on its powerful legs to centre `cx`, peaking `height` px up.
  const dLeap = (cx: number, height: number, secs = 0.5) => {
    dust(D.cx, D.at)
    D.turnTo(fFace)
    D.leap(jumpA(), height, secs, cx - D.w / 2)
    dust(D.cx, D.at)
  }
  // It strides in, then bounds the last stretch onto centre `cx`.
  const dPounce = (cx: number, height: number) => {
    dGo(D.cx + fFace * Math.max(0, Math.abs(cx - D.cx) - 55), 160)
    dLeap(cx, height, 0.5)
  }
  // Where Druddigon stands to strike Salamence: `k` of its body short of it.
  const atS = (k = 0.6) => S.cx - fFace * (S.body + D.body * k + 6)
  const both = () => settle(S, D)
  const pick = <T,>(xs: T[], n: number) => {
    const a = [...xs]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[a[i], a[j]] = [a[j]!, a[i]!]
    }
    return a.slice(0, n)
  }
  const tiltTo = (fromAlt: number, toAlt: number, dist: number) => (Math.atan2(fromAlt - toAlt, Math.max(1, dist)) * 180) / Math.PI
  // The frame `m` shows at `t`.
  const frameAt = (m: Mon, t: number) => {
    let v = -1
    for (const k of m.frames) if (k.t <= t + 1e-6) v = k.v
    return v
  }
  // `m` glowing `color` from `t0` to `t1`, flickering, following it wherever it moves.
  const aura = (m: Mon, color: string, t0: number, t1: number, rate = 0.08, op = 0.6) => {
    const ov = st.add(flashOf(m.mon, color, op), m.x, m.alt)
    ov.moves.length = 0
    ov.moves.push(...m.moves)
    ov.faces.length = 0
    ov.faces.push(...m.faces)
    for (let t = t0, i = 0; t < t1 - 1e-6; t += rate, i++) ov.frames.push({ t, v: i % 2 ? -1 : frameAt(m, t) })
    ov.frames.push({ t: t1, v: -1 })
    ov.at = Math.max(ov.at, t1)
  }
  // Stat changes: two arrows rising (red) or sinking (blue) over `m`'s head.
  const stat = (m: Mon, up: boolean, at: number) => {
    for (let i = 0; i < 2; i++) st.pop(up ? STAT_UP : STAT_DOWN, m, at + i * 0.18, 0.6, still, up ? 6 : -6, i ? 5 : -5)
  }
  // Streaks off a charge, the way it runs.
  const streaks = (m: Mon, t0: number, t1: number, s: Skin = WIND) => {
    for (let t = t0; t < t1; t += 0.08) fx(s, cxAt(m, t) - m.face * m.body, chest(m) + st.between(-6, 6), t, m.face, seq([0, 1], 3))
  }
  // Druddigon is too tired to move after a 150-power move: true while it recharges.
  let recharging = false

  // ---- Druddigon's moves -----

  // Scary Face: it rears up and glares with a roar; Salamence shrinks back (Speed falls).
  const scaryFace = () => {
    D.once(A(D, 'rear'))
    const f = lastOf(D, 'rear')
    const t = D.at
    D.hold(pose(f), 1)
    for (let i = 0; i < 2; i++) fx(ROAR, ...roarFrom(D, f), t + i * 0.3, fFace, seq([0, 1, 2], 5))
    flinch(S, t + 0.25, 0, fFace, '#8ab0ff', 2)
    stat(S, false, t + 0.4)
  }
  // Hone Claws: it rears and whets its claws, glinting (Attack and accuracy rise).
  const honeClaws = () => {
    D.once(A(D, 'rear'))
    const t = D.at
    D.hold(pose(lastOf(D, 'rear')), 1)
    for (let i = 0; i < 4; i++) st.spark(D.cx + fFace * D.body * 0.5, chest(D) + st.between(-6, 4), t + i * 0.18)
    stat(D, true, t + 0.3)
  }
  // Dragon Claw, Slash or Metal Claw: in close, a raking blow, and back.
  const claw = (kind: 'dragon' | 'slash' | 'metal') => () => {
    const back = D.cx
    if (kind === 'dragon') dPounce(atS(), 18)
    else dGo(atS(), 190)
    D.once(A(D, 'attack'))
    const t = D.at - 0.12
    const [sk, color] = kind === 'dragon' ? [CLAW, '#c8b8ff'] : kind === 'metal' ? [METAL, '#dfe6ee'] : [SLASH, '#ffffff']
    fx(sk, S.cx - fFace * S.body * 0.2, chest(S), t, fFace)
    if (kind !== 'slash') fx(sk, S.cx + fFace * 2, chest(S) + 3, t + 0.15, (-fFace) as Face)
    flinch(S, t, 14, fFace, color, 3)
    D.hold(idleA(D), 0.25)
    dGo(back, 150)
  }
  // Crunch: in close, and dark jaws snap shut on Salamence.
  const crunchD = () => {
    const back = D.cx
    dPounce(atS(0.5), 14)
    D.once(A(D, 'attack'))
    const t = D.at - 0.15
    fx(CRUNCH, S.cx - fFace * S.body * 0.3, S.alt + S.head * 0.6, t, fFace, seq([0, 1, 2, 2], 3))
    flinch(S, t + 0.1, 12, fFace, '#7a5a9a', 3)
    D.hold(idleA(D), 0.25)
    dGo(back, 150)
  }
  // Iron Head: its head turns to steel and it rams Salamence.
  const ironHead = () => {
    const back = D.cx
    const t0 = D.at
    D.hold(pose(frame0(D)), 0.45)
    dGo(atS(0.3), 300)
    aura(D, '#e8eef6', t0, D.at)
    const hit = D.at
    boom(EXP_M, S.cx - fFace * S.body * 0.4, chest(S) + 4, hit)
    for (let i = 0; i < 3; i++) st.spark(S.cx - fFace * S.body * 0.4, chest(S) + st.between(-3, 6), hit + i * 0.08)
    flinch(S, hit, 20, fFace, '#e8eef6', 3)
    D.hold(idleA(D), 0.3)
    dGo(back, 150)
  }
  // Superpower: it surges with power and slams Salamence, but its own Attack and Defense fall.
  // It springs clean out of sight and comes crashing down on Salamence.
  const superpower = () => {
    const back = D.cx
    const t0 = D.at
    D.hold(pose(lastOf(D, 'rear')), 0.6)
    dust(D.cx, D.at, 3)
    D.leap(upA(), 6, 0.35, D.x, STAGE_H + 10)
    D.hide()
    D.hold(pose0(D), 0.35)
    D.teleport(atS(0.35) - D.w / 2, STAGE_H + 10)
    D.leap(downA(), 0, 0.3, D.x, 0)
    D.once(A(D, 'attack'), 1.5)
    aura(D, '#ff7a3a', t0, D.at)
    const hit = D.at - 0.35
    boom(EXP_L, S.cx - fFace * S.body * 0.3, chest(S), hit)
    flash(hit, 0.45)
    quake(hit, 0.5)
    flinch(S, hit, 26, fFace, '#ffb080', 4)
    stat(D, false, hit + 0.3)
    D.hold(idleA(D), 0.4)
    dGo(back, 110)
  }
  // Dragon Tail: it spins and its tail sweeps Salamence clean off its mark.
  const dragonTailD = () => {
    const back = D.cx
    dGo(atS(0.4), 190)
    D.once(A(D, 'swing'))
    const t = D.at - 0.15
    fx(TAIL_ARC, S.cx - fFace * S.body * 0.2, chest(S) - 2, t, fFace)
    flinch(S, t, 40, fFace, '#c8b8ff', 3)
    D.hold(idleA(D), 0.3)
    dGo(back, 150)
  }
  // Fire Punch or Mega Punch: in close, a blow that bursts in flame or a flash.
  const punch = (fire: boolean) => () => {
    const back = D.cx
    dGo(atS(0.45), 200)
    D.once(A(D, 'attack'))
    const t = D.at - 0.12
    boom(fire ? EXP_M : BANG_M, S.cx - fFace * S.body * 0.3, chest(S), t)
    if (fire) for (let i = 0; i < 3; i++) smoke(S.cx + st.between(-6, 6), chest(S), t + 0.2 + i * 0.1)
    flinch(S, t, fire ? 16 : 22, fFace, fire ? '#ff8a2a' : '#fff4c0', 3)
    D.hold(idleA(D), 0.3)
    dGo(back, 150)
  }
  // Dig: it burrows into the ground, a ripple of dust runs under the canyon
  // floor, and it bursts up beneath Salamence.
  const dig = () => {
    const t0 = D.at
    dust(D.cx, t0, 3)
    D.glide(D.x, -D.skin.h - 2, 0.45, A(D, 'walk'))
    D.hide()
    const from = D.cx
    const to = atS(0.3)
    const n = 5
    for (let i = 1; i <= n; i++) dust(from + ((to - from) * i) / n, t0 + 0.45 + i * 0.16)
    const up = t0 + 0.45 + n * 0.16 + 0.15
    D.waitUntil(up)
    D.teleport(to - D.w / 2, -D.skin.h)
    D.leap(upA(), 24, 0.4, D.x, 0)
    boom(EXP_M, S.cx, 6, up + 0.1)
    dust(S.cx, up + 0.1, 3)
    quake(up + 0.1, 0.4)
    if (S.at < up + 0.1) S.hold(idleA(S), up + 0.1 - S.at)
    flinch(S, up + 0.1, 0, fFace, '#c8a070', 2)
    S.glide(S.x, 14, 0.25, hurtPose(S))
    S.glide(S.x + fFace * Math.min(16, room(S, fFace)), 0, 0.35, hurtPose(S))
    D.hold(idleA(D), 0.3)
    dGo(dMark, 120)
  }
  // Outrage: it flares red and rampages, ramming Salamence twice, then
  // reels, confused.
  const outrageD = () => {
    const back = D.cx
    const t0 = D.at
    D.hold(pose(lastOf(D, 'rear')), 0.5)
    for (let k = 0; k < 2; k++) {
      // The first a headlong charge, the second a bound.
      if (k) dPounce(atS(0.35), 14)
      else dGo(atS(0.35), 300)
      D.once(A(D, 'attack'))
      const hit = D.at - 0.12
      boom(EXP_M, S.cx - fFace * S.body * 0.3, chest(S), hit)
      flinch(S, hit, k ? 22 : 10, fFace, '#ff7a6a', 3)
      if (!k) D.moveTo(D.x - fFace * 18, 160, A(D, 'walk'), 1.2, 0, fFace)
    }
    aura(D, '#ff4a3a', t0, D.at)
    dizzy(D, D.at, 1)
    D.hold(hurtPose(D), 1)
    dGo(back, 110)
  }
  // Giga Impact (150): it gathers itself, glowing, then charges full tilt
  // and crashes into Salamence with everything it has.
  const gigaImpact = () => {
    const t0 = D.at
    D.hold(A(D, 'charge'), 1.1)
    aura(D, '#c07aff', t0, D.at)
    for (let i = 0; i < 6; i++) st.spark(D.cx + st.between(-D.body, D.body), st.between(4, D.head), t0 + i * 0.17)
    const t1 = D.at
    // A thundering charge, and a last bound into Salamence.
    dGo(atS(1.8), 340)
    D.leap(jumpA(), 10, 0.3, atS(0.2) - D.w / 2)
    aura(D, '#ffc83a', t1, D.at, 0.06, 0.75)
    streaks(D, t1, D.at, RAGE_GOLD)
    const hit = D.at
    boom(EXP_L, S.cx - fFace * S.body * 0.3, chest(S), hit)
    boom(EXP_M, S.cx + st.between(-8, 8), chest(S) + 10, hit + 0.15)
    flash(hit, 0.7)
    quake(hit, 0.9)
    flinch(S, hit, 36, fFace, '#ffe080', 4)
    // Spent: it staggers back a step.
    D.moveTo(D.x - fFace * 14, 60, hurtPose(D), 1, 0, fFace)
    return hit
  }
  // Hyper Beam (150): a gathering glow at its jaws, then a blazing beam
  // straight into Salamence.
  const hyperBeam = () => {
    const t0 = D.at
    D.hold(A(D, 'charge'), 0.9)
    const cm = mouth(D, lastOf(D, 'charge'))
    for (let i = 0; i < 4; i++) st.spark(cm.x + fFace * 3, cm.alt + st.between(-3, 3), t0 + 0.2 + i * 0.16)
    const sh = A(D, 'shoot')
    D.once(sh)
    const at = D.at - 0.1
    const m = mouth(D)
    const dist = Math.abs(S.cx - fFace * S.body * 0.3 - m.x)
    const reach = jet(m.x, m.alt, fFace, dist + 6, at, 1.1, HYPER, 16, tiltTo(m.alt, chest(S), dist))
    D.hold(pose(sh.seq[sh.seq.length - 1]!), 1.2)
    boom(EXP_L, S.cx - fFace * S.body * 0.3, chest(S), reach + 0.1)
    flash(reach + 0.1, 0.6)
    flinch(S, reach + 0.05, 30, fFace, '#fff0a0', 4)
    return reach + 0.05
  }

  // ---- Salamence's big moves -----

  // Fire Blast (110): a fireball from its jaws bursts into a great five-armed blaze.
  const fireBlastS = () => {
    const hold = mouthOpen(S)
    const m = mouth(S)
    const at = S.at
    const land = shot(FIRE_BALL, m.x + sFace * (FIRE_BALL.w / 2 - 5), m.alt, D.cx, chest(D), at, 220, loop(4, 3), sFace)
    S.hold(hold, Math.max(0.4, land - S.at + 0.2))
    const b = st.add(BLAST, D.cx - BLAST.w / 2, Math.max(0, chest(D) - BLAST.h / 2))
    b.waitUntil(land)
    b.hold(loop(3, 3), 0.9)
    b.hide()
    flinch(D, land, 14, sFace, '#ff8a2a', 4)
  }
  // Hydro Pump (110): a roaring jet of water from its jaws.
  const hydroPumpS = () => {
    const hold = mouthOpen(S)
    const m = mouth(S)
    const dist = Math.abs(D.cx - m.x)
    const reach = jet(m.x, m.alt, sFace, dist + 4, S.at, 1, WATER, 14, tiltTo(m.alt, chest(D), dist))
    S.hold(hold, 1.15)
    boom(SPLASH, D.cx, chest(D), reach + 0.1)
    flinch(D, reach + 0.05, 18, sFace, '#a8e4ff', 3)
  }
  // Earthquake (100): it leaps up and stomps down; the shock runs along the
  // canyon floor and heaves Druddigon off its feet.
  const earthquakeS = () => {
    dust(S.cx, S.at)
    S.leap(A(S, 'stomp'), 16, 0.6)
    const t = S.at
    quake(t, 1)
    flash(t, 0.25)
    dust(S.cx, t, 2)
    const n = 5
    for (let i = 1; i <= n; i++) dust(S.cx + ((D.cx - S.cx) * i) / n, t + i * 0.1)
    flinch(D, t + n * 0.1, 12, sFace, '#c8a070', 3)
    S.hold(idleA(S), 0.3)
  }
  const flamethrowerS = () => flamethrower([D])
  // Double-Edge (120): it backs off, crouches and charges in rolling; the recoil
  // (and Druddigon's Rough Skin) hurts it too.
  const doubleEdge = () => {
    // A run-up: it backs off a few paces and crouches before it charges.
    const gap = Math.abs(S.cx - D.cx)
    S.moveTo(S.x + fFace * clamp(80 - gap, 0, room(S, fFace)), 90, A(S, 'walk'), pace(90, 60), 0, sFace)
    S.hold(A(S, 'charge'), 0.35)
    const t1 = S.at
    S.moveTo(D.cx - sFace * (D.body * 0.5 + S.body * 0.6) - S.w / 2, 300, A(S, 'roll'), 1, 0, sFace)
    aura(S, '#ffffff', t1, S.at, 0.06)
    streaks(S, t1, S.at)
    const hit = S.at
    boom(EXP_L, D.cx, chest(D), hit)
    flash(hit, 0.6)
    quake(hit, 0.7)
    flinch(D, hit, 30, sFace, '#ffffff', 4)
    for (let i = 0; i < 3; i++) st.spark(S.cx + st.between(-8, 8), chest(S) + st.between(-4, 6), hit + 0.05 + i * 0.1)
    flinch(S, hit + 0.1, 12, fFace, '#ffd0c0', 2)
    S.glide(S.x, 0, 0.3, hurtPose(S))
    return hit
  }
  // Outrage (120): it flares violet-red and rampages, ramming Druddigon
  // twice, then reels, confused.
  const outrageS = () => {
    const t0 = S.at
    S.hold(A(S, 'charge'), 0.6)
    let hit = 0
    for (let k = 0; k < 2; k++) {
      swoop(D.cx - sFace * (D.body * 0.5 + S.body * 0.7), 300)
      S.once(A(S, 'attack'), 1.4)
      hit = S.at - 0.2
      boom(EXP_M, D.cx - sFace * D.body * 0.3, chest(D), hit)
      fx(CLAW, D.cx, chest(D), hit, sFace)
      flinch(D, hit, k ? 28 : 10, sFace, '#ff7a9a', 3)
      if (!k) swoop(S.cx - sFace * 20, 200)
    }
    aura(S, '#ff4a7a', t0, S.at)
    dizzy(S, S.at, 1)
    S.hold(idleA(S), 1)
    return hit
  }

  const bossFight = () => {
    // The sky darkens to blood-red as Druddigon stomps in from the far side.
    const t0 = S.at
    storm.waitUntil(t0)
    storm.once(seq([0, 1, 2, 3], 10))
    D.waitUntil(t0 + 0.4)
    D.turnTo(fFace)
    dGo(dMark, 70)
    for (let t = t0 + 0.7; t < D.at; t += 0.45) dust(cxAt(D, t), t)
    S.hold(idleA(S), Math.max(0, D.at - S.at))
    ;(rand() < 0.5 ? scaryFace : honeClaws)()

    // Two exchanges, each fight a different draw of moves.
    const dMoves = pick([claw('dragon'), claw(rand() < 0.5 ? 'slash' : 'metal'), crunchD, ironHead, superpower, dragonTailD, punch(true), punch(false), dig, outrageD], 2)
    const sMoves = pick([fireBlastS, hydroPumpS, earthquakeS, flamethrowerS], 2)
    for (let i = 0; i < 2; i++) {
      both()
      dMoves[i]!()
      both()
      sHome()
      both()
      sMoves[i]!()
      both()
      dHome()
    }

    // Its strongest: Giga Impact or Hyper Beam. Salamence is knocked flat...
    both()
    sHome()
    both()
    const hit = (rand() < 0.5 ? gigaImpact : hyperBeam)()
    S.hold(hurtPose(S), 1.4)
    dizzy(S, hit + 0.3, 1.2)
    // ...but Druddigon must recharge: frozen in place, spent energy fizzling off it.
    const tR = D.at
    recharging = true
    S.hop(idleA(S), 3, 0.35)
    S.hold(A(S, 'charge'), 0.8)
    for (let i = 0; i < 2; i++) fx(ROAR, ...roarFrom(S), S.at - 0.7 + i * 0.3, sFace, seq([0, 1, 2], 5))
    if (Math.abs(S.cx - sMark) > 30) sHome()
    const finish = (rand() < 0.5 ? doubleEdge : outrageS)()
    recharging = false
    for (let t = tR + 0.2; t < finish - 0.2; t += 0.4) {
      smoke(D.cx + st.between(-6, 6), D.alt + D.head * 0.8, t)
      st.spark(D.cx + st.between(-D.body, D.body) * 0.7, st.between(6, D.head), t + 0.2)
    }
    // Beaten, it reels and digs its way out of the fight.
    burrow(D)
    storm.hold(seq([3], 60), Math.max(0, D.at - storm.at))
    storm.once(seq([2, 1, 0], 10))
    storm.hide()
    sHome()
    S.hold(idleA(S), Math.max(0, D.at - S.at))

    // Salamence roars in triumph with a burst of flame, and flies off.
    S.hold(A(S, 'pose'), 1.2)
    S.hold(A(S, 'charge'), 1)
    for (let i = 0; i < 3; i++) fx(ROAR, ...roarFrom(S), S.at - 0.9 + i * 0.3, sFace, seq([0, 1, 2], 5))
    const tm = mouth(S, lastOf(S, 'charge'))
    jet(tm.x, tm.alt, sFace, 26, S.at - 0.6, 0.5, undefined, 12)
    S.hold(idleA(S), 0.6)
    dust(S.cx, S.at, 2)
    S.glide(S.x, 10, 0.4, flyA())
    S.moveTo(salSide === 1 ? W + 8 : -S.w - 8, 120, flyA(), 1, 2, salSide)
    S.hide()
  }

  // ---- The battle -------------------------------------------------------------

  // Salamence strides in to its mark and roars; pebbles rattle down the cliffs.
  S.moveTo(sMark - S.w / 2, 100, A(S, 'walk'), pace(100, 60), 0, sFace)
  for (let t = 0.3; t < S.at; t += 0.5) dust(cxAt(S, t) + salSide * S.body * 0.5, t)
  S.hold(idleA(S), 0.4)
  S.hold(A(S, 'charge'), 1.2)
  for (let i = 0; i < 3; i++) fx(ROAR, ...roarFrom(S), S.at - 1.1 + i * 0.3, sFace, seq([0, 1, 2], 5))
  const roared = S.at
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? st.between(edge, W * 0.25) : st.between(W * 0.75, W - edge)
    const p = st.add(SHARD, x, 34)
    p.waitUntil(roared - 0.8 + i * 0.12)
    p.glide(x + st.between(-3, 3), 0, 0.5, still)
    p.hold(still, 0.4)
    p.hide()
  }

  // Wave 1: Kabutops and Omastar.
  wake(kabutops, roared)
  wake(omastar, roared + 0.4)
  settle(S, kabutops, omastar)
  aquaJet(kabutops, rand() < 0.7)
  settle(S, kabutops, omastar)
  sHome()
  // Omastar shells up against the Flamethrower (it glances off in sparks)...
  const sh = A(omastar, 'shell')
  omastar.once(sh)
  const shelled = pose(sh.seq[sh.seq.length - 1]!)
  S.hold(idleA(S), Math.max(0, omastar.at - S.at))
  const hold = mouthOpen(S)
  jet(mouth(S).x, mouth(S).alt, sFace, Math.abs(omastar.cx - front(S)), S.at, 1, undefined, 14)
  for (let i = 0; i < 3; i++) st.spark(omastar.cx - sFace * omastar.body * 0.6, chest(omastar) + st.between(-3, 3), S.at + 0.3 + i * 0.25)
  S.hold(hold, 1.1)
  omastar.hold(shelled, Math.max(0, S.at - omastar.at))
  // ...while Kabutops, in front, catches the flame full on.
  flinch(kabutops, S.at - 0.8, 10, sFace, '#ff8a2a', 3)
  settle(S, kabutops, omastar)
  // A Crunch cracks Omastar out of its shell; Dragon Tail or Fly finishes Kabutops.
  crunch(omastar)
  settle(S, kabutops, omastar)
  rand() < 0.5 ? dragonTail(kabutops) : fly(kabutops)
  settle(S, kabutops, omastar)
  burrow(kabutops)
  omastar.hold(hurtPose(omastar), 0.3)
  burrow(omastar)
  sHome()

  // Wave 2: Armaldo and Cradily.
  const w2 = Math.max(S.at, kabutops.at, omastar.at) + 0.3
  wake(armaldo, w2)
  wake(cradily, w2 + 0.4)
  settle(S, armaldo, cradily)
  ancientPower(cradily, rand() < 0.75)
  settle(S, armaldo, cradily)
  sHome()
  rand() < 0.5 ? rockBlast(armaldo, rand() < 0.6) : cut(armaldo, rand() < 0.7, XSCISSOR)
  settle(S, armaldo, cradily)
  sHome()
  // Flamethrower, or Dragon Breath, through both.
  flamethrower([armaldo, cradily], rand() < 0.5 ? DRAGON : undefined)
  settle(S, armaldo, cradily)
  rand() < 0.5 ? fly(armaldo) : dragonClaw(armaldo)
  settle(S, armaldo, cradily)
  limpOff(armaldo)
  burrow(cradily)
  sHome()

  // Wave 3: Tyrantrum, and Aerodactyl swooping in from over the cliffs.
  const w3 = Math.max(S.at, cradily.at) + 0.3
  wake(tyrantrum, w3)
  aero.waitUntil(w3 + 0.5)
  aero.moveTo(aMark - aero.w / 2, 120, idleA(aero), 1, 2, fFace)
  aero.glide(aero.x, AERO_ALT, 0.3, idleA(aero))
  aero.turnTo(fFace)
  // Tyrantrum's roar answers Salamence's.
  tyrantrum.hold(pose(A(tyrantrum, 'attack').seq[1]!), 0.9)
  for (let i = 0; i < 2; i++) fx(ROAR, front(tyrantrum) + fFace * 9, tyrantrum.alt + tyrantrum.head * 0.68, tyrantrum.at - 0.8 + i * 0.3, fFace, seq([0, 1, 2], 5))
  settle(S, tyrantrum, aero)
  headSmash(tyrantrum, rand() < 0.75)
  settle(S, tyrantrum, aero)
  sHome()
  rand() < 0.5 ? rockSlide(aero, rand() < 0.7) : skyAttack(aero, rand() < 0.5)
  settle(S, tyrantrum, aero)
  sHome()
  // Draco Meteor on both.
  dracoMeteor([tyrantrum, aero])
  settle(S, tyrantrum, aero)
  burrow(tyrantrum)
  // Aerodactyl, dizzy, flaps away up over the cliffs.
  dizzy(aero, aero.at, 1.2)
  aero.hold(hurtPose(aero), 1.2)
  aero.turnTo((-salSide) as Face)
  aero.glide(salSide === 1 ? -aero.w - 8 : W + 8, STAGE_H + 4, 1.6, idleA(aero))
  aero.hide()

  // Salamence starts its victory roar...
  sHome()
  S.hold(idleA(S), Math.max(0, tyrantrum.at - S.at) + 0.3)
  S.hold(A(S, 'pose'), 1)
  bossFight()

  // The canyon all through: smoke from the volcano, pebbles trickling down;
  // then the backdrop fades.
  const end = S.at
  for (let t = 0.5; t < end - 1; t += st.between(0.9, 1.6)) {
    const p = st.add(SMOKE, vx - SMOKE.w / 2 + st.between(-3, 3), 34)
    p.waitUntil(t)
    p.glide(p.x + st.between(4, 10), 42, 1.4, PUFF_OUT)
    p.hide()
  }
  for (let t = 2; t < end - 2; t += st.between(2, 4)) {
    const x = rand() < 0.5 ? st.between(edge, W * 0.2) : st.between(W * 0.8, W - edge)
    const p = st.add(SHARD, x, 30)
    p.waitUntil(t)
    p.glide(x, 0, 0.6, still)
    p.hold(still, 0.3)
    p.hide()
  }
  walls.hold(seq([1], 60), Math.max(0, end - 0.6 - walls.at))
  walls.once(seq([0], 8))
  walls.hide()
  volcano.waitUntil(end - 0.6)
  volcano.hide()
  sunA.hold(seq([3], 60), Math.max(0, end - 0.8 - sunA.at))
  sunA.once(seq([2, 1, 0], 6))
  sunA.hide()
  dusk.hold(seq([3], 60), Math.max(0, end - 0.6 - dusk.at))
  dusk.once(seq([2, 1, 0], 8))
  dusk.hide()
  return st.done()
}
