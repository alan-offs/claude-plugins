// Scene 12: the legendary beasts' tag-team match, on a volcanic lakeshore at
// night. Team Entei (Entei, Raikou, Aerodactyl) holds the smoking rock on the
// left, under a volcano with lava in its cracks; Team Suicune (Suicune,
// Wailord, Milotic) holds the misty lake on the right, under an aurora.
// Suicune stands on the water, as it runs on it in the legends; Wailord and
// Milotic swim. One fighter from each team fights in the middle while the
// partners wait at their corners; a fighter tags out with a touch, and the
// partner leaps in. The moves, as in the games and the anime:
//   Entei: Sacred Fire (pillars of sacred flame bursting up toward the foe),
//     Flamethrower, Fire Spin (a ring of fire trapping the foe), Eruption.
//   Raikou: Thunder (bolts from the sky), Wild Charge (a crackling tackle),
//     Discharge (rings of current and bolts all round), Extreme Speed.
//   Aerodactyl: Rock Slide (rocks falling on the foe), Sky Attack (it glows,
//     climbs and dives in a blaze), Ancient Power (glowing rocks it hurls).
//   Suicune: Aurora Beam (a rainbow beam), Hydro Pump, Mirror Coat (a prism
//     that catches a move and fires it back twice as hard), Extreme Speed.
//   Wailord: Water Spout (a geyser raining on the foe), Body Slam (a belly
//     flop sending a wave), Surf (a great wave across the field).
//   Milotic: Hydro Pump, Twister (a whirlwind that lifts the foe), Attract
//     (hearts; the foe swoons), and Aqua Ring as it comes in.
// Partners join in now and then (one holds the foe, the other strikes). It
// ends in an all-out barrage meeting in the middle, then the winning team's
// finisher, a different team each time; the losers, dizzy, retreat.
import { SP, STAGE_H, rng, skin, type Anim, type Episode, type Face, type Skin } from './actor'
import {
  BOOM, JET_BURN, JET_GROW, VOLT, WATER, barrier, bigText, cloud, energyOrb, explosion, fireball, flameJet, flameRing, loop, outlined, puff, rock,
  scaled, seq, sky, still, tinted, twinkle,
} from './fx'
import { A, HEART, STARS, Stage, clamp, goC, type Mon } from './kit'

const WL = 9 // the lake's surface, px above the bottom of the strip

// ---- Effects -------------------------------------------------------------------

// A lightning bolt from (0, 0) to (dx, dy) (y down): a jagged line with a fork,
// a soft glow round a yellow body and a white core, in three jitter frames.
// `ox`/`oy` is where its start sits in the skin.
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
    const fork = `M${f(bx)} ${f(by)}l${f((ux * 0.6 + px * side * 0.8) * bl)} ${f((uy * 0.6 + py * side * 0.8) * bl)}`
    return (
      `<g stroke-linejoin="bevel"><path d="${main}${fork}" stroke="#ffe14d" stroke-opacity=".3" stroke-width="5"/>` +
      `<path d="${main}${fork}" stroke="#fff36b" stroke-width="2"/><path d="${main}" stroke="#ffffff"/></g>`
    )
  })
  return { skin: { w, h, art } as Skin, ox: -minX, oy: -minY }
}

// Little zigzag sparks over a w × h box, three frames: a body crackling.
const crackle = (w: number, h: number, seed: number): Skin => {
  const rand = rng(seed)
  const art = [0, 1, 2].map(() => {
    let d = ''
    for (let i = 0; i < 3 + Math.round(w / 12); i++) {
      const x = Math.round(2 + rand() * (w - 6))
      const y = Math.round(2 + rand() * (h - 6))
      d += rand() < 0.5 ? `M${x} ${y}l2 2l-1 1l3 2` : `M${x} ${y + 4}l2 -2l1 2l2 -3`
    }
    return `<path d="${d}" stroke="#fff36b"/>`
  })
  return { w, h, art }
}

// Discharge: rings of current spreading from the body, frame by frame.
const DISCHARGE: Skin = {
  w: 61,
  h: 61,
  art: [8, 14, 20, 25, 29].map(
    (r, i) =>
      `<circle cx="30.5" cy="30.5" r="${r}" stroke="#fff36b" stroke-width="2" stroke-dasharray="4 3" stroke-opacity="${(1 - i * 0.16).toFixed(2)}"/>` +
      `<circle cx="30.5" cy="30.5" r="${r - 2}" stroke="#ffffff" stroke-dasharray="2 5" stroke-opacity="${(0.9 - i * 0.15).toFixed(2)}"/>`,
  ),
}

// Aurora Beam: a rainbow band with a white core, `steps` lengths up to `max`,
// two flickers each (frame 2·(i-1)+k is length i·max/steps, flicker k), the
// colours rolling along as it flickers. Faces right.
const RAINBOW = ['#ff8ad8', '#ffd25a', '#9cff8a', '#7fd8ff', '#b48cff']
const auroraBeam = (max: number, steps: number): Skin => {
  const h = 13
  const art: string[] = []
  for (let i = 1; i <= steps; i++) {
    const l = Math.round((max * i) / steps)
    for (let k = 0; k < 2; k++) {
      const bands = RAINBOW.map((_, j) => `<rect y="${1.5 + j * 2}" width="${l}" height="2" fill="${RAINBOW[(j + k) % 5]}"/>`).join('')
      const glints = Array.from({ length: Math.floor(l / 16) }, (_, j) => `M${6 + j * 16 + k * 8} ${k ? 1.5 : 11.5}h2`).join('')
      art.push(`<rect width="${l}" height="${h}" fill="#bfeaff" fill-opacity=".22"/>${bands}<rect y="6" width="${l}" height="1" fill="#ffffff"/><path d="${glints}" stroke="#ffffff"/>`)
    }
  }
  return { w: max, h, art }
}

// A wave curling right (flip it for left), H tall, its crest foaming: two frames.
const wave = (H: number): Skin => {
  const w = Math.round(H * 1.4)
  const f = (v: number) => v.toFixed(1)
  const frame = (k: number) =>
    `<path d="M0 ${H}C${f(w * 0.35)} ${H} ${f(w * 0.42)} ${f(H * 0.2 + k)} ${f(w * 0.72)} ${f(k + 1)}C${f(w * 0.95)} ${f(k)} ${w} ${f(H * 0.32)} ${f(w * 0.84)} ${f(H * 0.42)}C${f(w * 0.92)} ${f(H * 0.62)} ${w} ${f(H * 0.82)} ${w} ${H}Z" fill="#2f86d8" fill-opacity=".8" stroke="#cdeeff" shape-rendering="auto"/>` +
    `<path d="M${f(w * 0.5)} ${f(H * 0.3 + k)}Q${f(w * 0.7)} ${f(k)} ${f(w * 0.86)} ${f(H * 0.2)}" stroke="#ffffff" stroke-width="2" shape-rendering="auto"/>` +
    `<path d="M${f(w * 0.3)} ${f(H * 0.75)}h3M${f(w * 0.55)} ${f(H * 0.6 - k)}h2M${f(w * 0.8)} ${f(H * 0.7)}h2" stroke="#e6fbff"/>`
  return { w, h: H, art: [frame(0), frame(1.5)] }
}
const WAVE_M = wave(16)
const WAVE_L = wave(30)

// Twister: a whirlwind of rings stacked wider upward, turning frame by frame.
const TWISTER: Skin = (() => {
  const w = 24
  const h = 40
  const art = [0, 1, 2].map(fr => {
    let s = ''
    for (let i = 0; i < 8; i++) {
      const off = Math.sin(i * 0.9 + fr * 2.1) * 2
      s += `<ellipse cx="${(w / 2 + off).toFixed(1)}" cy="${h - 3 - i * 5}" rx="${(3 + i * 1.2).toFixed(1)}" ry="1.8" stroke="${i % 2 ? '#c8fff0' : '#5fd0b8'}" shape-rendering="auto"/>`
    }
    return s
  })
  return { w, h, art }
})()

// Aqua Ring: a ring of water round the body, two frames.
const AQUA_RING: Skin = {
  w: 34,
  h: 9,
  art: [
    '<ellipse cx="17" cy="4.5" rx="15" ry="3.5" stroke="#a8e4ff" stroke-width="1.5" shape-rendering="auto"/><path d="M5 4h2M27 5h2" stroke="#ffffff"/>',
    '<ellipse cx="17" cy="4.5" rx="16" ry="4" stroke="#7fd8ff" stroke-width="1.5" shape-rendering="auto"/><path d="M10 1h2M23 8h2" stroke="#ffffff"/>',
  ],
}

const FIRE_S = explosion(5, 3)
const FIRE_M = explosion(9, 5)
const FIRE_L = explosion(15, 7)
const VOLT_S = explosion(5, 13, VOLT)
const VOLT_M = explosion(9, 15, VOLT)
const SPLASH_S = explosion(6, 17, WATER)
const SPLASH_M = explosion(10, 19, WATER)
const DUST = puff(4, '#8a7a6a', 7)
const STEAM = puff(5, '#e8eef2', 11)
const SMOKE = puff(4, '#4a4048', 3)
const BOULDER = scaled(rock(17), 2)
const OLD_ROCK = rock(29, '#e0c8ff')
const MAGMA = energyOrb(3, '#ffa21f', '#e0391a', '#ffd23f', 41, '#fff1a8')
const WATER_BLOB = energyOrb(3, '#7fd8ff', '#2f86d8', '#e6fbff', 43)
const PRISM = energyOrb(4, '#ffb8f0', '#8ad8ff', '#fff6a0', 47)
const VOLT_ORB = energyOrb(3, '#fff36b', '#f0a000', '#ffffff', 53)
const GLOW_ORB = energyOrb(4, '#fff2a0', '#ff9a3a', '#ffffff', 59)
const BALL = fireball(3, 10, 31)
const MIRROR = barrier('#c8f0ff')
const ICE = twinkle('#bfeaff')
const GOLD = twinkle('#ffe680')
const EMBER: Skin = { w: 2, h: 2, art: ['<rect width="2" height="2" fill="#ffb347"/>', '<rect width="1" height="1" fill="#ff6a1f"/>'] }
const VS = bigText(['X...X.XXX', 'X...X.X..', '.X.X..XXX', '.X.X....X', '..X...XXX'], '#ffe14d', '#5a1a00')
const TAG = outlined(['XXX.XXX.XXX', '.X..X.X.X..', '.X..XXX.X.X', '.X..X.X.X.X', '.X..X.X.XXX'], '#ffffff', '#3a2a6a')
const FLASH = (w: number): Skin => ({ w, h: STAGE_H, art: [`<rect width="${w}" height="${STAGE_H}" fill="#ffffff" fill-opacity=".22"/>`] })

// ---- Scenery -------------------------------------------------------------------

// The volcano on the left, its crater glowing (two flicker frames).
const volcano = (w: number): Skin => {
  const f = (v: number) => v.toFixed(0)
  const body = `<path d="M0 ${STAGE_H}L0 26L${f(w * 0.3)} 14L${f(w * 0.42)} 10L${f(w * 0.56)} 10L${f(w * 0.7)} 18L${w} ${STAGE_H}Z" fill="#24161c" fill-opacity=".85"/>`
  const lava = (op: number) =>
    `<ellipse cx="${f(w * 0.49)}" cy="10.5" rx="${f(w * 0.06)}" ry="1.5" fill="#ff7a1a" fill-opacity="${op}"/>` +
    `<path d="M${f(w * 0.47)} 11l-3 8l2 6l-3 9M${f(w * 0.55)} 11l2 7" stroke="#ff6a1f" stroke-opacity="${op}"/>`
  return { w, h: STAGE_H, art: [body + lava(0.75), body + lava(0.45)] }
}
// Dark rock along the bottom of the left side, lava glowing in its cracks.
const rockGround = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  let cracks = ''
  for (let x = 6; x < w - 8; x += 16 + rand() * 26) cracks += `M${Math.round(x)} 2.5h${2 + Math.floor(rand() * 4)}l2 1h3`
  const base = `<rect y="1" width="${w}" height="4" fill="#2a1c1c"/><path d="M0 .5H${w}" stroke="#4a3430"/>`
  return { w, h: 5, art: ['#ff6a1f', '#ffb347'].map(c => `${base}<path d="${cracks}" stroke="${c}"/>`) }
}
// The aurora over the lake: two ribbons waving (three frames).
const auroraSky = (w: number, x0: number): Skin => {
  const frame = (ph: number) =>
    (
      [
        ['#7affc1', 6],
        ['#b48cff', 11],
      ] as const
    )
      .map(([c, y]) => {
        let d = `M${Math.round(x0)} ${y}`
        for (let x = x0; x <= w + 12; x += 12) d += `L${Math.round(x)} ${(y + Math.sin(x / 23 + ph) * 3).toFixed(1)}`
        return `<path d="${d}" stroke="${c}" stroke-opacity=".32" stroke-width="4" shape-rendering="auto"/>`
      })
      .join('')
  return { w, h: STAGE_H, art: [0, 1.3, 2.6].map(frame) }
}
// The lake, from the shore to the right edge, with far hills and glints.
const lakeBack = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  const top = STAGE_H - WL - 3
  let hills = `M0 ${top}`
  for (let x = 0; x <= w + 20; x += 20) hills += `L${x} ${Math.round(top - 3 - rand() * 7)}`
  hills += `L${w} ${top}Z`
  const glints = (k: number) => Array.from({ length: Math.floor(w / 22) }, (_, i) => `M${i * 22 + ((i * 7 + k * 9) % 14)} ${top + 3 + ((i + k) % 3) * 2}h3`).join('')
  const body = `<path d="${hills}" fill="#1c2840" fill-opacity=".55"/><rect y="${top}" width="${w}" height="${WL + 3}" fill="#1e4a7a" fill-opacity=".55"/><path d="M0 ${top}.5H${w}" stroke="#7fb8e8" stroke-opacity=".6"/>`
  return { w, h: STAGE_H, art: [0, 1].map(k => `${body}<path d="${glints(k)}" stroke="#cdeeff" stroke-opacity=".7"/>`) }
}
// The near water over the swimmers' lower parts: a translucent band with a rolling crest.
const lakeFront = (w: number): Skin => {
  const h = WL + 3
  const frame = (ph: number) => {
    let d = `M0 ${Math.round(3 + Math.sin(ph))}`
    for (let x = 4; x <= w + 4; x += 4) d += `L${x} ${Math.round(3 + Math.sin(x / 9 + ph))}`
    return `<path d="${d}L${w + 4} ${h + 2}L0 ${h + 2}Z" fill="#2f86d8" fill-opacity=".42" stroke="#cdeeff" stroke-opacity=".75" shape-rendering="auto"/>`
  }
  return { w, h, art: [0, 2.1, 4.2].map(frame) }
}

// Skins built once per load.
const cache = new Map<string, Skin>()
const once = (key: string, make: () => Skin) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!)
const tintOf = (mon: string, color: string, op: number, k: number) => once(`${mon}${color}${op}${k}`, () => tinted(scaled(skin(mon), k), color, op))

type Team = 0 | 1
type F = Mon & { team: Team; alt0: number }
const SWIMMERS = ['wailord', 'milotic']

export const tagTeam = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const small = W < 520
  const K: Record<string, number> = {
    entei: small ? 0.95 : 1.1,
    raikou: small ? 0.95 : 1.1,
    suicune: small ? 0.95 : 1.1,
    aerodactyl: small ? 0.85 : 0.95,
    wailord: small ? 0.85 : 0.95,
    milotic: small ? 0.68 : 0.78,
  }
  const mid = W / 2
  const edge = W * 0.07
  const gap = clamp(W * 0.3, 110, 240)
  const shore = Math.round(mid + gap * 0.18)
  let seed = Math.floor(rand() * 1e6)

  // ---- The lakeshore ------------------------------------------------------------
  const skyA = st.add(sky(W, '#0d1430', '#4a2440', 0.3), 0)
  const auroraA = st.add(auroraSky(W, shore - 20), 0)
  const vw = Math.round(clamp(W * 0.32, 110, 260))
  const volcanoA = st.add(volcano(vw), 0)
  const lakeA = st.add(lakeBack(W - shore, Math.floor(rand() * 1e6)), shore)
  const groundA = st.add(rockGround(shore + 2, Math.floor(rand() * 1e6)), 0, 0)
  const flash = st.add(FLASH(W), 0)

  // The cast, the partners at the back drawn first.
  const big = (name: string, team: Team, alt0: number): F =>
    Object.assign(st.big(name, K[name]!, team === 0 ? -1 : 1, alt0), { team, alt0 }) as F
  const wailord = big('wailord', 1, 0)
  const milotic = big('milotic', 1, 0)
  const suicune = big('suicune', 1, WL - 1)
  const aero = big('aerodactyl', 0, 13)
  const raikou = big('raikou', 0, 0)
  const entei = big('entei', 0, 0)
  const teams: F[][] = [
    [entei, raikou, aero],
    [suicune, milotic, wailord],
  ]
  const everyone = [...teams[0]!, ...teams[1]!]
  const frontWater = st.add(lakeFront(W - shore + 4), shore - 2, 0)

  // Where each stands: the two in the ring at their spots, partners at the corner slots.
  const spot = (t: Team) => (t === 0 ? mid - gap / 2 : mid + gap / 2)
  // The two corner slots a body and a bit apart, as room allows.
  const slots: number[][] = [
    [edge + entei.w * 0.5, Math.min(edge + entei.w * 1.35, spot(0) - entei.w * 0.95)],
    [W - edge - wailord.w * 0.5, Math.max(W - edge - wailord.w * 1.3, spot(1) + wailord.w * 0.85)],
  ]
  const active: F[] = [entei, suicune]
  const slotOf = new Map<F, number>([
    [aero, 0],
    [raikou, 1],
    [wailord, 0],
    [milotic, 1],
  ])

  const dirOf = (m: F): Face => (m.team === 0 ? 1 : -1)
  const foe = (m: F) => active[1 - m.team]!
  const isActive = (m: F) => active[m.team] === m
  const frame0 = (m: F) => SP[m.mon]!.anim.idle![0]!
  const pose0 = (m: F): Anim => ({ seq: [frame0(m)], ticks: [60] })
  // Six big sprites share every second of the strip, so resting is cheap: the
  // swimmers float still (the water moves round them) and Aerodactyl beats its
  // wings on two frames.
  const aeroIdle = SP.aerodactyl!.anim.idle!
  const FLAP: Anim = { seq: [aeroIdle[0]!, aeroIdle[2]!], ticks: [9] }
  const idleA = (m: F) => (SWIMMERS.includes(m.mon) ? pose0(m) : m.mon === 'aerodactyl' ? FLAP : A(m, 'idle'))
  const moveA = (m: F) => (m.mon === 'aerodactyl' ? FLAP : A(m, 'walk'))
  const front = (m: F) => m.cx + m.face * (m.body + 1)
  const mouth = (m: F) => ({ x: m.cx + m.face * m.body * 0.85, alt: m.alt + m.head * 0.62 })
  const chest = (m: F) => m.alt + m.head * 0.5
  const settle = () => {
    const t = Math.max(...everyone.map(m => m.at))
    for (const m of everyone) if (m.at < t) m.hold(idleA(m), t - m.at)
    return t
  }
  // How far an active fighter may be pushed back: never into its partners.
  const bounds = (m: F) => (m.team === 0 ? [slots[0]![1]! + entei.w * 0.6, shore - 12] : [shore + 12, slots[1]![1]! - wailord.w * 0.55])
  const shove = (m: F, px: number, speed = 110) => {
    if (!isActive(m) || px <= 0) return
    const [lo, hi] = bounds(m)
    const to = clamp(m.cx - dirOf(m) * px, lo!, hi!)
    if (Math.abs(to - m.cx) > 1) goC(m, to, speed, pose0(m), 1, 0, m.face)
  }
  // Back to their spots between exchanges.
  const recentre = () => {
    for (const m of active) {
      if (Math.abs(m.cx - spot(m.team)) > 8) goC(m, spot(m.team), 90, moveA(m), 1.4, 0, dirOf(m))
      if (Math.abs(m.alt - m.alt0) > 0.5) m.glide(m.x, m.alt0, 0.3, moveA(m))
      m.turnTo(dirOf(m))
    }
    settle()
  }

  // ---- Effects helpers ----------------------------------------------------------

  const boom = (s: Skin, cx: number, alt: number, at: number) => {
    const p = st.add(s, cx - s.w / 2, Math.max(-s.h * 0.25, alt - s.h / 2))
    p.waitUntil(at)
    p.once(BOOM)
    p.hide()
  }
  const rise = (s: Skin, cx: number, alt: number, at: number, n = 2, up = 10) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(s, cx - s.w / 2 + st.between(-5, 5), alt)
      p.waitUntil(at + i * 0.18)
      p.glide(p.x + st.between(-4, 4), alt + up, 0.9, seq([0, 1, 2, 3], 13))
      p.hide()
    }
  }
  const skyFlash = (at: number, n = 2) => {
    for (let i = 0; i < n; i++) {
      flash.showAt(at + i * 0.14, 0)
      flash.showAt(at + i * 0.14 + 0.06, -1)
    }
  }
  // A shot from centre (x, alt) to (toX, toAlt), leaving at `at`; resolves to its arrival.
  const fly = (s: Skin, x: number, alt: number, toX: number, toAlt: number, at: number, speed: number, face: Face, apex?: number) => {
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.turnTo(face)
    p.waitUntil(at)
    const secs = Math.hypot(toX - x, toAlt - alt) / speed
    const a = loop(s.art.length, 3)
    if (apex !== undefined) {
      p.glide((x + toX) / 2 - s.w / 2, apex - s.h / 2, secs / 2, a)
      p.glide(toX - s.w / 2, toAlt - s.h / 2, secs / 2, a)
    } else p.glide(toX - s.w / 2, toAlt - s.h / 2, secs, a)
    p.hide()
    return p.at
  }
  // A cone of fire (or water) from (mx, ma) the way `face` looks, `deg` below
  // level, `len` long; it grows out at `at` and holds `secs`. Resolves when it reaches.
  const jet = (pal: Record<string, string> | undefined, mx: number, ma: number, face: Face, len: number, deg: number, at: number, secs: number, h = 15) => {
    const J = flameJet(len, h, deg, seed++, pal)
    const x = face === 1 ? mx - J.ox : mx - (J.skin.w - J.ox)
    const p = st.add(J.skin, x, ma - (J.skin.h - J.oy))
    p.turnTo(face)
    p.waitUntil(at)
    // A long jet costs a lot per frame: it grows and flickers on fewer of them.
    const long = len > 110
    p.once(long ? seq([1, 2], 4) : JET_GROW)
    p.hold(long ? seq([3, 5], 3) : JET_BURN, secs)
    p.hide()
    return at + 0.15
  }
  // A lightning bolt from the top of the strip down to (x, toAlt) at `at`.
  const strike = (x: number, toAlt: number, at: number) => {
    const x0 = x + st.between(-12, 12)
    const B = bolt(x - x0, STAGE_H - toAlt, seed++, 5)
    const p = st.add(B.skin, x0 - B.ox, STAGE_H - (B.skin.h - B.oy))
    p.waitUntil(at)
    p.hold(loop(3, 2), 0.28)
    p.hide()
    boom(VOLT_S, x, toAlt, at + 0.05)
  }
  // `m` takes a blow at `at`: it stiffens for `secs` under flashes of `color`
  // ('shock' strobes dark and yellow with sparks), then is shoved back `push` px.
  const react = (m: F, at: number, secs: number, color: string, push: number) => {
    m.hold(idleA(m), Math.max(0, at - m.at))
    const f0 = frame0(m)
    const k = K[m.mon]!
    if (color === 'shock') {
      const a = st.add(tintOf(m.mon, '#1a1a22', 0.85, k), m.x, m.alt)
      const b = st.add(tintOf(m.mon, '#fff36b', 0.8, k), m.x, m.alt)
      a.turnTo(m.face)
      b.turnTo(m.face)
      for (let t = at, i = 0; t < at + secs; t += 0.08, i++) {
        a.showAt(t, i % 2 ? -1 : f0)
        b.showAt(t, i % 2 ? f0 : -1)
      }
      a.showAt(at + secs, -1)
      b.showAt(at + secs, -1)
      a.waitUntil(at + secs)
      b.waitUntil(at + secs)
      const c = st.add(crackle(Math.round(m.w * 0.7), Math.round(m.head), seed++), m.cx - m.w * 0.35, m.alt)
      c.waitUntil(at)
      c.hold(loop(3, 3), secs)
      c.hide()
    } else {
      const ov = st.add(tintOf(m.mon, color, 0.85, k), m.x, m.alt)
      ov.turnTo(m.face)
      for (let t = at, i = 0; t < at + secs; t += 0.09, i++) ov.showAt(t, i % 2 ? -1 : f0)
      ov.showAt(at + secs, -1)
      ov.waitUntil(at + secs)
    }
    m.hold(pose0(m), secs)
    shove(m, push)
  }
  // Fire on a water Pokémon (or water on a fire one) hisses up as steam.
  const steam = (m: F, at: number, attackerTeam: Team) => {
    if (m.team !== attackerTeam) rise(STEAM, m.cx, m.alt + m.head * 0.4, at, 2, 12)
  }
  // Out of the way: ground fighters hop back, the flier lifts, swimmers dive.
  const dodge = (m: F, at: number) => {
    m.hold(idleA(m), Math.max(0, at - 0.3 - m.at))
    const a0 = m.alt
    if (m.mon === 'aerodactyl') {
      m.glide(m.x - dirOf(m) * 10, 1, 0.25, idleA(m))
      m.glide(m.x, a0, 0.45, idleA(m))
    } else if (SWIMMERS.includes(m.mon)) {
      m.glide(m.x, a0 - 20, 0.3, idleA(m))
      m.hold(idleA(m), 0.45)
      m.glide(m.x, a0, 0.3, idleA(m))
    } else {
      const [lo, hi] = bounds(m)
      m.hop(idleA(m), 10, 0.5, clamp(m.cx - dirOf(m) * 24, lo!, hi!) - m.w / 2)
    }
  }
  // Something over `m`'s head (inside the strip, however tall it is).
  const overHead = (s: Skin, m: F, at: number, secs: number, a: Anim) => {
    const p = st.add(s, m.cx - s.w / 2, Math.min(m.alt + m.head - 1, STAGE_H - s.h))
    p.waitUntil(at)
    p.hold(a, secs)
    p.hide()
  }

  // ---- Team Entei's moves ---------------------------------------------------------

  // Sacred Fire: Entei roars, and pillars of sacred flame burst up from the
  // ground, marching on the foe; the last erupts beneath it.
  const sacredFire = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.hold(A(S, 'charge'), 0.6)
    boom(FIRE_S, S.cx - dir * S.body * 0.3, S.alt + S.head - 2, S.at - 0.4)
    S.once(A(S, 'special'))
    const t0 = S.at - 0.4
    const target = hit ? X.cx : X.cx + dir * (X.body + 4)
    for (let i = 0; i < 3; i++) {
      const x = target - dir * (2 - i) * 18
      jet(undefined, x, 0, 1, i === 2 ? 40 : 26, -90, t0 + i * 0.2, i === 2 ? 0.9 : 0.4, i === 2 ? 16 : 11)
      boom(FIRE_S, x, 2, t0 + i * 0.2)
    }
    if (hit) {
      react(X, t0 + 0.5, 0.9, '#ff8a2a', 18)
      steam(X, t0 + 0.8, S.team)
    } else dodge(X, t0 + 0.3)
    S.hold(idleA(S), 0.3)
  }
  // Flamethrower: a stream of fire from the mouth.
  const flamethrower = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    const sh = A(S, 'shoot')
    S.once({ seq: sh.seq.slice(0, 2), ticks: sh.ticks.slice(0, 2) })
    const at = S.at
    const secs = 1.1
    const mo = mouth(S)
    const tx = hit ? X.cx - dir * X.body * 0.3 : X.cx - dir * X.body
    const ta = chest(X)
    const deg = (Math.atan2(mo.alt - ta, Math.abs(tx - mo.x)) * 180) / Math.PI
    const reach = jet(undefined, mo.x, mo.alt, dir, Math.hypot(tx - mo.x, mo.alt - ta) + 6, deg, at, secs)
    S.hold({ seq: [sh.seq[2]!], ticks: [60] }, secs + 0.15)
    if (hit) {
      react(X, reach, secs, '#ff8a2a', 16)
      steam(X, reach + 0.4, S.team)
    } else dodge(X, at)
    S.hold(idleA(S), 0.2)
  }
  // Fire Spin: a fireball bursts into a ring of fire round the foe and holds it.
  const fireSpin = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.once(A(S, 'shoot'))
    const mo = mouth(S)
    const land = fly(BALL, mo.x, mo.alt, hit ? X.cx : X.cx - dir * (X.body + 4), chest(X), S.at - 0.2, 220, dir)
    if (!hit) {
      dodge(X, land - 0.1)
      boom(FIRE_S, X.cx, chest(X), land)
      S.hold(idleA(S), Math.max(0, land - S.at) + 0.2)
      return
    }
    const R = Math.max(X.head * 0.42, 11)
    const ring = flameRing(R, seed++)
    const p = st.add(ring, X.cx - ring.w / 2, chest(X) - ring.h / 2)
    p.waitUntil(land)
    p.hold(loop(4, 3), 1.4)
    p.hide()
    react(X, land, 1.4, '#ff8a2a', 10)
    steam(X, land + 0.5, S.team)
    S.hold(idleA(S), Math.max(0, land + 1.4 - S.at))
  }

  // Thunder: Raikou crackles and calls bolts down from the sky.
  const thunder = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.hold(A(S, 'charge'), 0.6)
    const c = st.add(crackle(Math.round(S.w * 0.7), Math.round(S.head), seed++), S.cx - S.w * 0.35, S.alt)
    c.waitUntil(S.at - 0.6)
    c.hold(loop(3, 3), 0.9)
    c.hide()
    const at = S.at
    skyFlash(at, 3)
    for (let i = 0; i < 3; i++) strike(hit ? X.cx + st.between(-4, 4) : X.cx + dir * (X.body + 12) + st.between(-4, 4), hit ? chest(X) : 0, at + i * 0.16)
    S.hold(A(S, 'shoot'), 0.6)
    if (hit) react(X, at, 0.7, 'shock', 14)
    else dodge(X, at + 0.2)
    S.hold(idleA(S), 0.2)
  }
  // Wild Charge: wrapped in current, it hurls itself into the foe.
  const wildCharge = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    const back = S.cx
    S.hold(A(S, 'charge'), 0.4)
    const contact = hit ? X.cx - dir * (X.body + S.body * 0.5) : X.cx - dir * (X.body + S.body + 10)
    const t0 = S.at
    const c = st.add(crackle(Math.round(S.w * 0.7), Math.round(S.head), seed++), S.cx - S.w * 0.35, S.alt)
    c.waitUntil(t0)
    const secs = Math.abs(contact - S.cx) / 280
    c.glide(contact - S.w * 0.35, S.alt, secs, loop(3, 3))
    c.hold(loop(3, 3), 0.3)
    c.hide()
    goC(S, contact, 280, A(S, 'walk'), 3, 0, dir)
    S.once(A(S, 'attack'), 1.4)
    const t = S.at - 0.25
    if (hit) {
      boom(VOLT_M, X.cx - dir * X.body * 0.5, chest(X), t)
      react(X, t, 0.5, 'shock', 24)
    } else dodge(X, t0)
    goC(S, back, 160, A(S, 'walk'), 2, 0, dir)
    S.hold(idleA(S), 0.2)
  }
  // Discharge: rings of current burst out, bolts lash all round, one at the foe.
  const discharge = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.hold(A(S, 'charge'), 0.5)
    const at = S.at
    for (let i = 0; i < 2; i++) {
      const r = st.add(DISCHARGE, S.cx - DISCHARGE.w / 2, chest(S) - DISCHARGE.h / 2)
      r.waitUntil(at + i * 0.25)
      r.once(seq([0, 1, 2, 3, 4], 3))
      r.hide()
    }
    const sx = S.cx + dir * S.body * 0.5
    const sa = chest(S)
    const zap = (tx: number, ta: number, t: number) => {
      const B = bolt(tx - sx, sa - ta, seed++, 4)
      const p = st.add(B.skin, sx - B.ox, sa - (B.skin.h - B.oy))
      p.waitUntil(t)
      p.hold(loop(3, 2), 0.3)
      p.hide()
    }
    zap(S.cx - dir * 30, 0, at + 0.1)
    zap(S.cx + dir * 20, 0, at + 0.2)
    zap(hit ? X.cx : X.cx - dir * X.body, hit ? chest(X) : 2, at + 0.3)
    S.hold(A(S, 'charge'), 0.7)
    if (hit) react(X, at + 0.3, 0.6, 'shock', 12)
    else dodge(X, at + 0.2)
  }
  // Extreme Speed: gone in a streak of afterimages, and a blow from nowhere.
  const extremeSpeed = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    const back = S.cx
    const a0 = S.alt
    S.hold(idleA(S), 0.2)
    const contact = X.cx - dir * (X.body + S.body * 0.4)
    const t0 = S.at
    const color = S.mon === 'raikou' ? '#ffe680' : '#bfeaff'
    for (let i = 1; i <= 2; i++) {
      const g = st.add(tintOf(S.mon, color, 0.3 + i * 0.15, K[S.mon]!), S.x + (contact - back) * (i / 3), S.alt)
      g.turnTo(dir)
      g.waitUntil(t0 + i * 0.05)
      g.hold(pose0(S), 0.22)
      g.hide()
    }
    const toAlt = X.mon === 'aerodactyl' ? X.alt : 0
    S.glide(contact - S.w / 2, toAlt, 0.16, A(S, 'walk'))
    S.once(A(S, 'attack'), 1.6)
    if (hit) {
      st.spark(X.cx - dir * X.body * 0.6, chest(X), S.at - 0.25, true)
      react(X, S.at - 0.25, 0.3, '#ffffff', 22)
    } else dodge(X, t0)
    S.glide(back - S.w / 2, a0, 0.2, A(S, 'walk'))
    S.turnTo(dir)
    S.hold(idleA(S), 0.2)
  }

  // Rock Slide: Aerodactyl screeches and rocks crash down on the foe.
  const rockSlide = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.once(A(S, 'shoot'))
    const at = S.at - 0.1
    for (let i = 0; i < 4; i++) {
      const x = (hit ? X.cx : X.cx + dir * (X.body + 14)) + st.between(-14, 14)
      const r = st.add(BOULDER, x - BOULDER.w / 2, STAGE_H)
      r.waitUntil(at + i * 0.13)
      const ground = hit && i % 2 === 0 ? Math.max(0, chest(X) - 4) : 0
      r.glide(x - BOULDER.w / 2, ground, 0.35, still)
      boom(DUST, x, 2, r.at)
      r.glide(x - BOULDER.w / 2 + st.between(-6, 6), 0, 0.15, still)
      r.hold(still, 0.35)
      r.hide()
    }
    if (hit) react(X, at + 0.35, 0.7, '#ffffff', 12)
    else dodge(X, at + 0.2)
    S.hold(idleA(S), Math.max(0, at + 1 - S.at))
  }
  // Sky Attack: it glows gold, climbs, and dives into the foe in a blaze.
  const skyAttack = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    const a0 = S.alt
    const back = S.cx
    const g = st.add(tintOf(S.mon, '#ffe680', 0.6, K[S.mon]!), S.x, S.alt)
    g.turnTo(S.face)
    for (let t = S.at, i = 0; t < S.at + 0.8; t += 0.1, i++) g.showAt(t, i % 2 ? -1 : SP[S.mon]!.anim.idle![i % 4]!)
    g.showAt(S.at + 0.8, -1)
    g.waitUntil(S.at + 0.8)
    S.hold(pose0(S), 0.8)
    const top = Math.min(STAGE_H - S.skin.h, a0 + 6)
    S.glide(S.x - dir * 14, top, 0.3, idleA(S))
    const contact = hit ? X.cx - dir * X.body * 0.6 : X.cx - dir * (X.body + 10)
    const toAlt = Math.max(0, chest(X) - S.head * 0.5)
    const t0 = S.at
    const trail = st.add(GLOW_ORB, S.cx - GLOW_ORB.w / 2, chest(S) - GLOW_ORB.h / 2)
    trail.waitUntil(t0)
    trail.glide(contact - GLOW_ORB.w / 2, toAlt + S.head * 0.5 - GLOW_ORB.h / 2, 0.22, loop(3, 2))
    trail.hide()
    S.glide(contact - S.w / 2, toAlt, 0.22, A(S, 'strike'))
    if (hit) {
      boom(FIRE_M, X.cx - dir * X.body * 0.4, chest(X), S.at)
      st.spark(X.cx, chest(X), S.at, true)
      react(X, S.at, 0.5, '#fff2a0', 26)
    } else dodge(X, t0)
    S.glide(back - S.w / 2, a0, 0.5, idleA(S))
  }
  // Ancient Power: rocks rise round it in a glow, then fly at the foe.
  const ancientPower = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.hold(A(S, 'shoot'), 0.5)
    const at = S.at - 0.5
    let first = Infinity
    for (let i = 0; i < 3; i++) {
      const r = st.add(OLD_ROCK, S.cx + (i - 1) * 12 - OLD_ROCK.w / 2, 0)
      r.waitUntil(at + i * 0.1)
      r.glide(r.x, clamp(S.alt + S.head * 0.5 + (i % 2) * 6, 6, 38), 0.4, seq([1], 60))
      r.hold(seq([1], 60), 0.3)
      const tx = hit ? X.cx + st.between(-5, 5) : X.cx - dir * (X.body + 4)
      const ta = hit ? chest(X) + st.between(-4, 4) : 2
      r.glide(tx - OLD_ROCK.w / 2, ta - OLD_ROCK.h / 2, Math.abs(tx - r.cx) / 240, seq([1], 60))
      r.hide()
      boom(DUST, tx, ta, r.at)
      first = Math.min(first, r.at)
    }
    if (hit) react(X, first, 0.6, '#e0c8ff', 14)
    else dodge(X, first - 0.2)
    S.hold(idleA(S), Math.max(0, first - S.at) + 0.2)
  }

  // ---- Team Suicune's moves -------------------------------------------------------

  // Aurora Beam: a rainbow beam that rimes the foe with ice.
  const aurora = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    const sp = A(S, S.mon === 'suicune' ? 'special' : 'shoot')
    S.once(sp)
    const mo = mouth(S)
    const x0 = front(S)
    const x1 = hit ? X.cx - dir * X.body * 0.3 : X.cx - dir * X.body
    const G = Math.max(20, Math.abs(x1 - x0))
    const STEPS = 8
    const b = st.add(auroraBeam(G, STEPS), dir === 1 ? x0 : x0 - G, mo.alt - 6.5)
    b.turnTo(dir)
    b.waitUntil(S.at)
    b.once(seq(Array.from({ length: STEPS }, (_, i) => i * 2), 1))
    const land = b.at
    b.hold(seq([(STEPS - 1) * 2, (STEPS - 1) * 2 + 1], 3), 0.9)
    b.hide()
    S.hold({ seq: [sp.seq[sp.seq.length - 1]!], ticks: [60] }, Math.max(0, b.at - S.at))
    if (hit) {
      react(X, land, 0.9, '#bfeaff', 18)
      for (let i = 0; i < 4; i++) {
        const p = st.add(ICE, X.cx + st.between(-X.body, X.body) - 2, st.between(2, X.alt + X.head - 4))
        p.waitUntil(land + i * 0.15)
        p.hold(loop(2, 5), 0.5)
        p.hide()
      }
    } else dodge(X, S.at - 0.8)
    S.hold(idleA(S), 0.2)
  }
  // Hydro Pump: a blast of water that drives the foe back.
  const hydroPump = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    const sh = A(S, 'shoot')
    S.once({ seq: sh.seq.slice(0, 2), ticks: sh.ticks.slice(0, 2) })
    const at = S.at
    const secs = 1
    const mo = mouth(S)
    const tx = hit ? X.cx - dir * X.body * 0.3 : X.cx - dir * X.body
    const ta = chest(X)
    const deg = (Math.atan2(mo.alt - ta, Math.abs(tx - mo.x)) * 180) / Math.PI
    const reach = jet(WATER, mo.x, mo.alt, dir, Math.hypot(tx - mo.x, mo.alt - ta) + 6, deg, at, secs, 14)
    S.hold({ seq: [sh.seq[sh.seq.length - 1]!], ticks: [60] }, secs + 0.15)
    if (hit) {
      boom(SPLASH_S, tx, ta, reach + 0.2)
      react(X, reach, secs, '#7fd8ff', 26)
      steam(X, reach + 0.3, S.team)
    } else dodge(X, at)
    S.hold(idleA(S), 0.2)
  }
  // Mirror Coat: the foe's attack comes; a prism catches it and fires it back
  // twice as hard.
  const mirrorCoat = (S: F, X: F) => {
    const dirX = dirOf(X)
    X.once(A(X, 'shoot'))
    const shot = X.mon === 'entei' ? BALL : X.mon === 'raikou' ? VOLT_ORB : OLD_ROCK
    const mo = mouth(X)
    const wallX = S.cx - dirX * (S.body + 6)
    const t = fly(shot, mo.x, mo.alt, wallX, chest(S), X.at - 0.2, 200, dirX)
    S.hold(A(S, 'charge'), Math.max(0, t - 0.4 - S.at))
    const bar = st.add(MIRROR, wallX - MIRROR.w / 2, 2)
    bar.waitUntil(t - 0.35)
    bar.once(seq([0, 1, 2], 4))
    bar.showAt(t, 3)
    bar.waitUntil(t)
    bar.hold(seq([3, 1, 2], 4), 0.5)
    bar.hide()
    S.hold(A(S, 'charge'), 0.5)
    const land = fly(PRISM, wallX, chest(S), X.cx, chest(X), t + 0.4, 280, dirOf(S))
    boom(X.mon === 'raikou' ? VOLT_M : FIRE_M, X.cx, chest(X), land)
    for (let i = 0; i < 3; i++) {
      const p = st.add(GOLD, X.cx + st.between(-14, 14), chest(X) + st.between(-8, 8))
      p.waitUntil(land + i * 0.1)
      p.hold(loop(2, 4), 0.4)
      p.hide()
    }
    react(X, land, 0.6, '#ffb8f0', 28)
    S.hold(idleA(S), Math.max(0, land - S.at) + 0.2)
  }
  // Water Spout: a geyser from the blowhole, raining down on the foe.
  const waterSpout = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.once(A(S, 'shoot'))
    const bx = S.cx - dir * S.body * 0.15
    const ba = S.alt + S.head - 4
    const at = S.at - 0.3
    jet(WATER, bx, ba, 1, STAGE_H - ba + 6, -90, at, 1.1, 16)
    let first = Infinity
    for (let i = 0; i < 4; i++) {
      const tx = (hit ? X.cx : X.cx - dir * (X.body + 10)) + st.between(-10, 10)
      const ta = hit ? chest(X) + st.between(-6, 6) : 2
      const t = fly(WATER_BLOB, bx, STAGE_H - 4, tx, ta, at + 0.35 + i * 0.14, 190, dir, 46)
      boom(SPLASH_S, tx, ta, t)
      first = Math.min(first, t)
    }
    if (hit) {
      react(X, first, 0.8, '#7fd8ff', 16)
      steam(X, first + 0.3, S.team)
    } else dodge(X, first - 0.3)
    S.hold(idleA(S), Math.max(0, first - S.at) + 0.3)
  }
  // Body Slam: Wailord heaves up and belly-flops, and the wave runs at the foe.
  const bodySlam = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    const a0 = S.alt
    S.glide(S.x, a0 + 6, 0.45, A(S, 'walk'))
    S.glide(S.x + dir * 10, a0, 0.2, A(S, 'walk'))
    boom(SPLASH_M, front(S), 4, S.at)
    const wv = st.add(WAVE_M, front(S) - WAVE_M.w / 2, 0)
    wv.turnTo(dir)
    wv.waitUntil(S.at)
    const to = hit ? X.cx - dir * X.body * 0.3 : X.cx + dir * (X.body + 20)
    wv.glide(to - WAVE_M.w / 2, 0, Math.abs(to - wv.cx) / 170, loop(2, 5))
    wv.hide()
    if (hit) {
      boom(SPLASH_M, to, 8, wv.at)
      react(X, wv.at - 0.1, 0.5, '#7fd8ff', 22)
      steam(X, wv.at + 0.2, S.team)
    } else {
      X.hold(idleA(X), Math.max(0, wv.at - Math.abs(to - X.cx) / 170 - 0.35 - X.at))
      X.hop(idleA(X), 18, 0.7)
    }
    S.glide(S.x - dir * 10, a0, 0.4, A(S, 'walk'))
  }
  // Surf: a great wave rises before it and sweeps across to the foe, or
  // (`to` given) all the way to there.
  const surf = (S: F, X: F, hit: boolean, to?: number) => {
    const dir = dirOf(S)
    S.hold(A(S, 'shoot'), 0.6)
    const wv = st.add(WAVE_L, front(S) - WAVE_L.w / 2, -WAVE_L.h)
    wv.turnTo(dir)
    wv.waitUntil(S.at - 0.4)
    wv.glide(wv.x, 0, 0.35, loop(2, 5))
    const end = to ?? (hit ? X.cx : X.cx + dir * (X.body + 30))
    wv.glide(end - WAVE_L.w / 2, 0, Math.abs(end - wv.cx) / 160, loop(2, 5))
    wv.glide(wv.x, -WAVE_L.h, 0.4, loop(2, 5))
    wv.hide()
    const reach = S.at - 0.05 + Math.abs(X.cx - front(S)) / 160
    if (hit) {
      boom(SPLASH_M, X.cx, chest(X), reach)
      react(X, reach, 0.6, '#7fd8ff', 26)
      steam(X, reach + 0.3, S.team)
    } else {
      X.hold(idleA(X), Math.max(0, reach - 0.45 - X.at))
      X.hop(idleA(X), 20, 0.8)
    }
    S.hold(idleA(S), Math.max(0, wv.at - S.at - 0.4))
  }
  // Twister: a whirlwind that runs at the foe and spins it up off the ground.
  const twister = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.once(A(S, 'shoot'))
    const tw = st.add(TWISTER, front(S) - TWISTER.w / 2, 0)
    tw.waitUntil(S.at - 0.2)
    const to = hit ? X.cx : X.cx + dir * (X.body + 26)
    tw.glide(to - TWISTER.w / 2, 0, Math.abs(to - tw.cx) / 150, loop(3, 3))
    const land = tw.at
    tw.hold(loop(3, 3), 0.9)
    tw.hide()
    if (hit) {
      X.hold(idleA(X), Math.max(0, land - X.at))
      const a0 = X.alt
      X.glide(X.x, Math.min(a0 + 9, STAGE_H - X.skin.h), 0.3, pose0(X))
      for (let i = 0; i < 4; i++) {
        X.turnTo((i % 2 ? dirOf(X) : -dirOf(X)) as Face)
        X.hold(pose0(X), 0.12)
      }
      X.turnTo(dirOf(X))
      X.glide(X.x, a0, 0.25, pose0(X))
      react(X, X.at, 0.3, '#c8fff0', 16)
    } else dodge(X, land - 0.4)
    S.hold(idleA(S), 0.3)
  }
  // Attract: hearts drift over; the foe swoons and forgets to fight.
  const attract = (S: F, X: F, hit: boolean) => {
    const dir = dirOf(S)
    S.hold(A(S, 'charge'), 0.5)
    const sx = S.cx + dir * S.body * 0.5
    let land = Infinity
    for (let i = 0; i < 3; i++) {
      const t = fly(HEART, sx, chest(S) + 6, X.cx + st.between(-6, 6), X.alt + X.head * 0.7, S.at + i * 0.2, 110, dir, 42)
      land = Math.min(land, t)
    }
    S.hold(A(S, 'charge'), 0.6)
    X.hold(idleA(X), Math.max(0, land - X.at))
    if (hit) {
      overHead(HEART, X, land, 1.6, loop(2, 10))
      for (let i = 0; i < 3; i++) {
        X.hop(pose0(X), 2, 0.35)
        X.turnTo((i % 2 ? dirOf(X) : -dirOf(X)) as Face)
      }
      X.turnTo(dirOf(X))
      X.hold(pose0(X), 0.4)
    } else {
      // It shakes them off.
      X.turnTo((-dirOf(X)) as Face)
      X.hold(idleA(X), 0.3)
      X.turnTo(dirOf(X))
    }
  }
  // Aqua Ring: rings of water rise round Milotic, sparkling.
  const aquaRing = (S: F) => {
    const at = S.at
    for (let i = 0; i < 3; i++) {
      const r = st.add(AQUA_RING, S.cx - AQUA_RING.w / 2, 2)
      r.waitUntil(at + i * 0.3)
      r.glide(r.x, clamp(S.head - 6, 10, 38), 0.9, loop(2, 6))
      r.hide()
    }
    for (let i = 0; i < 3; i++) {
      const p = st.add(ICE, S.cx + st.between(-S.body, S.body), st.between(6, S.head))
      p.waitUntil(at + 0.3 + i * 0.25)
      p.hold(loop(2, 5), 0.4)
      p.hide()
    }
    S.hold(A(S, 'charge'), 1.4)
  }

  type Move = (S: F, X: F, hit: boolean) => void
  const MOVES: Record<string, Move[]> = {
    entei: [sacredFire, flamethrower, fireSpin],
    raikou: [thunder, wildCharge, discharge, extremeSpeed],
    aerodactyl: [rockSlide, skyAttack, ancientPower],
    suicune: [aurora, hydroPump, extremeSpeed, (S, X) => mirrorCoat(S, X)],
    wailord: [waterSpout, bodySlam, surf],
    milotic: [hydroPump, twister, attract],
  }
  // Moves a partner can throw in from its corner.
  const ASSIST: Record<string, Move> = { raikou: thunder, aerodactyl: rockSlide, entei: sacredFire, wailord: waterSpout, milotic: attract }

  // ---- Tagging ---------------------------------------------------------------------

  // `out` runs back to its corner and touches `inn`, who leaps into the ring.
  const tag = (out: F, inn: F) => {
    const t = out.team
    const slot = slotOf.get(inn)!
    const sx = slots[t]![slot]!
    const meet = sx + dirOf(out) * (inn.body + out.body) * 0.75
    goC(out, meet, 130, SWIMMERS.includes(out.mon) ? pose0(out) : moveA(out), 1.8, 0, (-dirOf(out)) as Face)
    if (Math.abs(out.alt - out.alt0) > 0.5) out.glide(out.x, out.alt0, 0.2, moveA(out))
    inn.hold(idleA(inn), Math.max(0, out.at - inn.at))
    const touch = (meet + inn.cx) / 2
    st.spark(touch, Math.min(chest(out), chest(inn)) + 4, out.at)
    const p = st.add(TAG, touch - TAG.w / 2, Math.min(STAGE_H - TAG.h, Math.max(out.alt + out.head, inn.alt + inn.head) - 2))
    p.waitUntil(out.at)
    p.glide(p.x, p.alt + 3, 0.7, still)
    p.hide()
    out.hold(idleA(out), 0.25)
    inn.hold(idleA(inn), 0.25)
    // In leaps the partner; the other takes its place at the corner.
    if (inn.mon === 'aerodactyl') inn.glide(spot(t) - inn.w / 2, inn.alt0, 0.7, idleA(inn))
    else if (SWIMMERS.includes(inn.mon)) goC(inn, spot(t), 170, pose0(inn), 1, 0, dirOf(inn))
    else inn.hop(pose0(inn), 14, 0.7, spot(t) - inn.w / 2)
    inn.turnTo(dirOf(inn))
    out.hold(idleA(out), Math.max(0, inn.at - out.at))
    goC(out, sx, 70, SWIMMERS.includes(out.mon) ? pose0(out) : moveA(out), 1, 0, (-dirOf(out)) as Face)
    out.turnTo(dirOf(out))
    slotOf.delete(inn)
    slotOf.set(out, slot)
    active[t] = inn
    if (inn.mon === 'milotic') aquaRing(inn)
    settle()
  }

  // One exchange: a random one of the two attacks with one of its moves.
  const exchange = (S?: F) => {
    settle()
    const s = S ?? active[rand() < 0.5 ? 0 : 1]!
    const list = MOVES[s.mon]!
    list[Math.floor(rand() * list.length)]!(s, foe(s), rand() < 0.72)
    settle()
    for (const m of everyone) m.hold(idleA(m), st.between(0.25, 0.5))
    recentre()
  }
  // A double team: a partner throws in its move from the corner, then the
  // fighter in the ring follows up on the stunned foe.
  const doubleTeam = (t: Team) => {
    settle()
    const helpers = teams[t]!.filter(m => !isActive(m) && ASSIST[m.mon])
    if (!helpers.length) return exchange(active[t])
    const h = helpers[Math.floor(rand() * helpers.length)]!
    const a = active[t]!
    const X = foe(a)
    ASSIST[h.mon]!(h, X, true)
    a.hold(idleA(a), Math.max(0, h.at + 0.1 - a.at))
    const list = MOVES[a.mon]!.filter(m => m !== MOVES.suicune![3])
    list[Math.floor(rand() * list.length)]!(a, X, true)
    settle()
    for (const m of everyone) m.hold(idleA(m), 0.4)
    recentre()
  }

  // ---- The match -------------------------------------------------------------------

  // Into position: Team Entei over the rock, Team Suicune over the lake.
  // One team at a time, so the strip never carries six walkers at once; the
  // swimmers glide in low in the water.
  const walkIn = (m: F, at: number) => {
    m.waitUntil(at)
    const to = isActive(m) ? spot(m.team) : slots[m.team]![slotOf.get(m)!]!
    goC(m, to, clamp(W * 0.18, 70, 150), SWIMMERS.includes(m.mon) ? pose0(m) : moveA(m), 1.3, 0, dirOf(m))
    m.turnTo(dirOf(m))
  }
  walkIn(aero, 0.4)
  walkIn(raikou, 0.8)
  walkIn(entei, 1.4)
  const teamIn = Math.max(aero.at, raikou.at, entei.at) - 0.6
  walkIn(wailord, teamIn)
  walkIn(milotic, teamIn + 0.5)
  walkIn(suicune, teamIn + 1)
  let t = settle()
  // Line-up poses: Entei roars in a burst of flame, Raikou crackles, Aerodactyl
  // screeches; Suicune shimmers in the aurora, Wailord spouts, Milotic glows.
  const vs = st.add(VS, mid - VS.w / 2, 26)
  vs.waitUntil(t)
  vs.hold(still, 1.6)
  vs.hide()
  entei.hold(A(entei, 'charge'), 1)
  boom(FIRE_M, entei.cx - entei.body * 0.3, entei.head, t + 0.3)
  rise(SMOKE, entei.cx, entei.head, t + 0.8)
  raikou.hold(A(raikou, 'charge'), 1)
  strike(raikou.cx, raikou.head * 0.6, t + 0.5)
  aero.once(A(aero, 'shoot'))
  // Team Suicune answers a beat later.
  t += 1.4
  for (const m of teams[1]!) m.hold(idleA(m), t - m.at)
  suicune.hold(A(suicune, 'special'), 1, 0.6)
  for (let i = 0; i < 5; i++) {
    const p = st.add(ICE, suicune.cx + st.between(-suicune.w * 0.5, suicune.w * 0.5), st.between(suicune.alt + 4, suicune.alt + suicune.head))
    p.waitUntil(t + i * 0.2)
    p.hold(loop(2, 5), 0.5)
    p.hide()
  }
  wailord.hold({ seq: [SP.wailord!.anim.shoot![1]!], ticks: [60] }, 1)
  jet(WATER, wailord.cx - dirOf(wailord) * wailord.body * 0.15, wailord.alt + wailord.head - 4, 1, 14, -90, t + 0.3, 0.8, 10)
  milotic.hold(idleA(milotic), 0.8)
  aquaRing(milotic)
  t = settle()
  for (const m of everyone) m.hold(idleA(m), 0.6)

  // Round 1: Entei against Suicune.
  for (let i = 0; i < 3; i++) exchange()
  tag(entei, raikou)
  tag(suicune, milotic)
  // Round 2: Raikou against Milotic, and Team Suicune double-teams.
  exchange()
  doubleTeam(1)
  exchange()
  tag(milotic, wailord)
  // Round 3: Raikou against Wailord, and Team Entei answers in kind.
  exchange()
  doubleTeam(0)
  tag(raikou, aero)
  // Round 4: Aerodactyl against Wailord.
  exchange()
  exchange()
  tag(aero, entei)
  tag(wailord, suicune)
  exchange()

  // The all-out: every one of them fires at once; it all meets in the middle.
  t = settle()
  const clashX = (spot(0) + spot(1)) / 2
  const clashA = 24
  let meet = t
  for (const m of everyone) {
    // One frame of its shooting pose each: six full animations at once would not fit a chunk.
    const sh = A(m, m.mon === 'suicune' ? 'special' : 'shoot')
    m.hold({ seq: [sh.seq[Math.min(1, sh.seq.length - 1)]!], ticks: [60] }, 0.5)
    const mo = mouth(m)
    const shot =
      m.mon === 'entei' ? BALL : m.mon === 'raikou' ? VOLT_ORB : m.mon === 'aerodactyl' ? OLD_ROCK : m.mon === 'suicune' ? PRISM : WATER_BLOB
    const apex = isActive(m) ? undefined : 44
    meet = Math.max(meet, fly(shot, mo.x, mo.alt, clashX, clashA, m.at - 0.2, 220, dirOf(m), apex))
  }
  boom(FIRE_L, clashX, clashA, meet)
  boom(VOLT_M, clashX - 8, clashA + 4, meet + 0.1)
  boom(SPLASH_M, clashX + 8, clashA - 4, meet + 0.15)
  skyFlash(meet, 3)
  rise(STEAM, clashX, 14, meet + 0.3, 4, 16)
  for (const m of active) react(m, meet + 0.1, 0.3, '#ffffff', 18)
  t = settle()
  for (const m of everyone) m.hold(idleA(m), 0.6)
  recentre()

  // The finisher: a different team takes it each time.
  const winner: Team = rand() < 0.5 ? 0 : 1
  const losers = teams[1 - winner]!
  t = settle()
  if (winner === 0) {
    // Raikou's Thunder, Aerodactyl's Rock Slide, and Entei's Eruption on them all.
    const [w0, w1, w2] = [entei, raikou, aero]
    thunder(w1, milotic, true)
    w2.hold(idleA(w2), 1.2)
    rockSlide(w2, wailord, true)
    w0.hold(idleA(w0), 2.4)
    w0.hold(A(w0, 'charge'), 0.9)
    const at = w0.at
    w0.once(A(w0, 'special'))
    boom(FIRE_L, w0.cx - w0.body * 0.2, w0.head + 2, at)
    let first = Infinity
    for (let i = 0; i < 4; i++) {
      const X = losers[i % 3]!
      const tx = X.cx + st.between(-8, 8)
      const land = fly(MAGMA, w0.cx, w0.head, tx, chest(X), at + 0.15 + i * 0.18, 200, 1, 46)
      boom(i < 2 ? FIRE_M : FIRE_S, tx, chest(X), land)
      first = Math.min(first, land)
    }
    react(suicune, first, 1, '#ff8a2a', 20)
    steam(suicune, first + 0.4, 0)
    w0.hold(idleA(w0), Math.max(0, first + 1.2 - w0.at))
    sacredFire(w0, suicune, true)
  } else {
    // Suicune's Aurora Beam, Milotic's Twister, and Wailord's Surf over them all.
    aurora(suicune, entei, true)
    milotic.hold(idleA(milotic), 1.4)
    twister(milotic, raikou, true)
    settle()
    surf(wailord, entei, true, edge - 10)
    const reach = wailord.at
    for (const X of [raikou, aero]) {
      const at = reach - 0.3 - Math.abs(X.cx - edge) / 160
      react(X, Math.max(X.at, at), 0.6, '#7fd8ff', 0)
      steam(X, at + 0.3, 1)
    }
  }
  t = settle()
  // The losers reel, stars round their heads, and retreat: Team Entei into the
  // smoke on the left, Team Suicune off across the lake.
  for (const m of losers) {
    overHead(STARS, m, t, 1.8, loop(4, 6))
    m.hold(pose0(m), 1.8)
  }
  const away: Face = winner === 0 ? 1 : -1
  for (const m of losers) {
    m.turnTo(away)
    if (m.mon === 'aerodactyl') m.glide(away === 1 ? W + 8 : -m.w - 8, Math.max(2, m.alt - 6), 1.6, idleA(m))
    else goC(m, away === 1 ? W + m.w : -m.w, clamp(W * 0.1, 45, 90), moveA(m), 0.8)
    m.hide()
  }
  // The winners celebrate.
  const champs = teams[winner]!
  t = Math.max(...champs.map(m => m.at))
  for (const m of champs) m.hold(idleA(m), t - m.at)
  if (winner === 0) {
    entei.hold(A(entei, 'charge'), 1.2)
    for (let i = 0; i < 3; i++) jet(undefined, entei.cx + (i - 1) * 16, 0, 1, 24 + (i % 2) * 10, -90, t + 0.2 + i * 0.15, 0.6, 10)
    raikou.hold(A(raikou, 'charge'), 1.2)
    strike(raikou.cx + 10, 0, t + 0.4)
    aero.glide(aero.x, Math.min(STAGE_H - aero.skin.h, aero.alt + 4), 0.6, idleA(aero))
    aero.glide(aero.x, aero.alt0, 0.6, idleA(aero))
  } else {
    suicune.hold(A(suicune, 'special'), 1.2, 0.6)
    for (let i = 0; i < 6; i++) {
      const p = st.add(i % 2 ? ICE : GOLD, suicune.cx + st.between(-24, 24), st.between(8, 40))
      p.waitUntil(t + i * 0.18)
      p.hold(loop(2, 5), 0.5)
      p.hide()
    }
    wailord.once(A(wailord, 'shoot'))
    jet(WATER, wailord.cx - dirOf(wailord) * wailord.body * 0.15, wailord.alt + wailord.head - 4, 1, 20, -90, t + 0.3, 1, 12)
    aquaRing(milotic)
  }
  t = Math.max(...champs.map(m => m.at)) + 0.6
  for (const m of champs) {
    m.hold(idleA(m), Math.max(0, t - m.at))
    m.turnTo((-dirOf(m)) as Face)
    if (m.mon === 'aerodactyl') m.glide(winner === 0 ? -m.w - 8 : W + 8, m.alt, 1.8, idleA(m))
    else goC(m, winner === 0 ? -m.w : W + m.w, clamp(W * 0.12, 50, 110), moveA(m), 1)
    m.hide()
  }

  // ---- The backdrop, all through ------------------------------------------------
  const endT = Math.max(...everyone.map(m => m.at))
  skyA.once(seq([0, 1, 2, 3], 12))
  skyA.hold(seq([3], 60), Math.max(0, endT - 0.6 - skyA.at))
  skyA.once(seq([2, 1, 0], 8))
  skyA.hide()
  for (const a of [auroraA, lakeA, frontWater]) {
    a.hold(loop(a.skin.art.length, 20), endT)
    a.hide()
  }
  volcanoA.hold(loop(2, 24), endT)
  volcanoA.hide()
  groundA.hold(loop(2, 30), endT)
  groundA.hide()
  // Smoke from the crater and the vents, embers rising off the rock, mist on the lake.
  for (let tt = 0.5; tt < endT - 2; tt += st.between(1.4, 2.4)) rise(SMOKE, vw * 0.49, 36, tt, 1, 10)
  const vents = [shore * 0.3, shore * 0.62]
  for (let tt = 1; tt < endT - 2; tt += st.between(1.6, 2.8)) rise(SMOKE, vents[Math.floor(rand() * 2)]!, 3, tt, 1, 8)
  for (let tt = 0.8; tt < endT - 3; tt += st.between(0.7, 1.4)) {
    const e = st.add(EMBER, st.between(edge, shore - 10), st.between(0, 6))
    e.waitUntil(tt)
    e.glide(e.x + st.between(-10, 10), STAGE_H - 4, st.between(2, 3), loop(2, 8))
    e.hide()
  }
  for (let i = 0; i < 2; i++) {
    const m = st.add(cloud(Math.round(clamp(W * 0.08, 30, 60)), '#dff4ff', 0.14), shore + (W - shore) * (0.2 + i * 0.4), 4 + i * 3)
    m.showAt(0, 0)
    m.glide(m.x + (i ? -24 : 24), m.alt, endT)
    m.hide()
  }
  return st.done()
}
