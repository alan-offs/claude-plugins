// Scene 8: the grass fight. Bulbasaur's line against Chikorita's, evolving
// twice, in a spring meadow: flowers in bloom, butterflies, pollen on the
// breeze. Each stage fights with its own moves, as in the games and anime:
//   1. Bulbasaur lashes with Vine Whip and plants Leech Seed (the sprout binds
//      the foe and drains it back in little green orbs); Chikorita throws
//      Razor Leaf from its head leaf. Both Tackle.
//   2. Ivysaur puffs Sleep Powder and hits the dozing foe with a Razor Leaf
//      volley, or Takes Down; Bayleef leaps in with Body Slam or sends Magical
//      Leaf, glowing leaves that rise and home in.
//   3. Venusaur raises Frenzy Plant (roots burst up along the ground and
//      under the foe) and charges Solar Beam as the sun blazes; Meganium spins
//      into Petal Dance, a storm of petals. The finisher is a Solar Beam clash
//      both pour everything into, or the winner's own great move; the loser,
//      dizzy, trudges off.
import { SP, STAGE_H, pix, rng, skin, type Anim, type Episode, type Face, type Skin } from './actor'
import { BOOM, SOLAR, beam, cloud, energyOrb, explosion, flower, grass, hills, loop, outlined, puff, scaled, seq, sky, still, tinted, twinkle, veil, PUFF_OUT } from './fx'
import { A, STARS, Stage, clamp, goC, morph, type Mon } from './kit'

// How much larger than its sprite each one is drawn, so each stage grows.
const K: Record<string, number> = { bulbasaur: 1.35, ivysaur: 1.75, venusaur: 1.65, chikorita: 1.4, bayleef: 1.3, meganium: 1.3 }
const BULBA = ['bulbasaur', 'ivysaur', 'venusaur']
const CHIKO = ['chikorita', 'bayleef', 'meganium']

// ---- Effects drawn for this scene ---------------------------------------

// A leaf (or petal) as a little lens of pixels turned to four angles: spun
// through its frames it tumbles as it flies. `a`/`b` are its half length and width.
const lens = (fill: string, edge: string, rib: string | null, a = 2.4, b = 1.15, n = 7): Skin => {
  const c = (n - 1) / 2
  const art = [0, 45, 90, 135].map(deg => {
    const th = (deg * Math.PI) / 180
    const rows = Array.from({ length: n }, (_, y) =>
      Array.from({ length: n }, (_, x) => {
        const u = (x - c) * Math.cos(th) + (y - c) * Math.sin(th)
        const v = -(x - c) * Math.sin(th) + (y - c) * Math.cos(th)
        const d = (u / a) ** 2 + (v / b) ** 2
        if (d > 1.15) return '.'
        if (rib && Math.abs(v) < 0.45 && Math.abs(u) < a * 0.7) return 'r'
        return d > 0.6 ? 'e' : 'f'
      }).join(''),
    )
    return pix(rows, { f: fill, e: edge, r: rib ?? fill })
  })
  return { w: n, h: n, art }
}
const LEAF = lens('#5fd35a', '#2f8f3a', '#c8f7a0', 3.2, 1.5, 9)
const BIG_LEAF = lens('#5fd35a', '#2f8f3a', '#c8f7a0', 4.2, 1.9, 11)
const PETALS = [lens('#ffb3d6', '#e0609a', null, 1.9, 1.1, 5), lens('#ff8ac0', '#d0407e', null, 1.9, 1.1, 5), lens('#ffe0ef', '#ff8ac0', null, 1.9, 1.1, 5)]
// Magical Leaf: a leaf in a halo that shifts colour as it spins.
const MAGIC_LEAF: Skin = {
  w: 9,
  h: 9,
  art: ['#ff9ad5', '#ffe680', '#8ae0ff', '#c9a0ff'].map(
    (c, i) => `<circle cx="4.5" cy="4.5" r="4.3" fill="${c}" fill-opacity=".45"/>${LEAF.art[i]!}`,
  ),
}
const SEED: Skin = {
  w: 4,
  h: 4,
  art: [pix(['.dd.', 'dbbd', 'dbbd', '.dd.'], { d: '#6b4220', b: '#c89a5a' }), pix(['.dd.', 'dbgd', 'dbbd', '.dd.'], { d: '#6b4220', b: '#c89a5a', g: '#7bd35a' })],
}
const DRAIN = energyOrb(1, '#b8ff8a', '#4caf50', '#e8ffd8', 3)
const SPORES = puff(5, '#a6d8ff', 11)
const SPORE_DOTS: Skin = {
  w: 13,
  h: 9,
  art: [0, 1].map(k =>
    pix(
      ['..x....x.....', 'x....x....x..', '...x.....x..x', '.x....x.x....', '....x.....x..', 'x.x....x.....', '.....x....x.x', '..x.....x....', '.x...x.....x.'].map(r =>
        k ? r.split('').reverse().join('') : r,
      ),
      { x: '#e8f6ff' },
    ),
  ),
}
const Z = outlined(['XXX', '..X', '.X.', 'X..', 'XXX'], '#bfe3ff', '#24476b')
const POP_S = explosion(5, 3, SOLAR)
const POP_M = explosion(8, 5, SOLAR)
const POP_L = explosion(15, 9, SOLAR)
const DUST = puff(5, '#b9a37a', 5)
const DIRT: Skin = { w: 2, h: 2, art: [pix(['dm', 'md'], { d: '#5b3e22', m: '#8a6236' })] }
const MOTE = twinkle('#fff6a0')
const FLOWER_GLOW = energyOrb(3, '#fff6a0', '#f2d23a', '#ffffff', 19, '#ffffff')
const CLASH = energyOrb(5, '#fff6a0', '#c8f07a', '#ffffff', 23)
// The sun in the top corner, its rays turning a little each frame (Sunny
// Day); its centre sits at (C, C) in the skin.
const SUN_C = 6
const SUN_RAYS: Skin = (() => {
  const r = 9
  const n = 44
  const c = SUN_C
  const art = [0, 1, 2].map(f => {
    let rays = ''
    for (let i = 0; i < 10; i++) {
      const a = ((i * 36 + f * 12) * Math.PI) / 180
      const out = r + 14 + (i % 2) * 8
      rays += `<path d="M${(c + Math.cos(a) * (r + 3)).toFixed(1)} ${(c + Math.sin(a) * (r + 3)).toFixed(1)}L${(c + Math.cos(a) * out).toFixed(1)} ${(c + Math.sin(a) * out).toFixed(1)}" stroke="#fff3a0" stroke-opacity=".7" stroke-width="2"/>`
    }
    return `<circle cx="${c}" cy="${c}" r="${r + 6}" fill="#fff6c0" fill-opacity=".35"/>${rays}<circle cx="${c}" cy="${c}" r="${r}" fill="#fff3a0"/><circle cx="${c}" cy="${c}" r="${r - 3}" fill="#ffffff"/>`
  })
  return { w: n, h: n, art }
})()
const BUTTERFLY = [
  ['#ffe680', '#c89a1e'],
  ['#ffffff', '#9a9a9a'],
  ['#ffb3d6', '#c8507e'],
].map(
  ([w, e]): Skin => ({
    w: 5,
    h: 4,
    art: [pix(['ww.ww', 'webew', '.wbw.', '..b..'], { w: w!, e: e!, b: '#3a2a1a' }), pix(['.....', 'wwbww', '.ebe.', '..b..'], { w: w!, e: e!, b: '#3a2a1a' })],
  }),
)
const POLLEN: Skin = { w: 1, h: 1, art: ['<rect width="1" height="1" fill="#fff6a0"/>', '<rect width="1" height="1" fill="#ffffff" fill-opacity=".8"/>'] }

// Vine Whip: two vines from (0, 0) out to (dx, dy) (dy downward), arching
// up as they go. Frames 0-2 lash out, 3 cracks at the tip, 4-5 pull back.
// `ox`/`oy` is where the vines start in the skin.
const vines = (dx: number, dy: number) => {
  const bulges = [10, 4]
  const pad = 3
  const curve = (b: number, t: number) => {
    const cx = dx * 0.45
    const cy = Math.min(0, dy) - b
    const u = 1 - t
    return [2 * u * t * cx + t * t * dx, 2 * u * t * cy + t * t * (dy + (b > 6 ? -2 : 2))] as const
  }
  let minX = 0, minY = 0, maxX = 0, maxY = 0
  for (const b of bulges)
    for (let t = 0; t <= 1.001; t += 0.05) {
      const [x, y] = curve(b, t)
      minX = Math.min(minX, x); maxX = Math.max(maxX, x)
      minY = Math.min(minY, y); maxY = Math.max(maxY, y)
    }
  const ox = -minX + pad
  const oy = -minY + pad
  const w = Math.ceil(maxX - minX + 2 * pad)
  const h = Math.ceil(maxY - minY + 2 * pad)
  const at = (b: number, t: number) => {
    const [x, y] = curve(b, t)
    return [x + ox, y + oy] as const
  }
  const frame = (g: number, crack: boolean) =>
    bulges
      .map(b => {
        const d = 'M' + Array.from({ length: 13 }, (_, i) => at(b, (g * i) / 12).map(v => v.toFixed(1)).join(' ')).join('L')
        const nubs = [0.35, 0.65]
          .filter(t => t < g)
          .map(t => {
            const [x, y] = at(b, t)
            return `<ellipse cx="${x.toFixed(1)}" cy="${(y - 1.5).toFixed(1)}" rx="1.6" ry=".8" fill="#7bd35a"/>`
          })
          .join('')
        const [tx, ty] = at(b, g)
        const tip = crack ? `<path d="M${(tx - 2).toFixed(1)} ${(ty - 2).toFixed(1)}l4 4m0 -4l-4 4" stroke="#ffffff"/>` : ''
        return `<path d="${d}" stroke="#235e27" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#7bd35a" stroke-width="1.2" fill="none"/>${nubs}${tip}`
      })
      .join('')
  const art = [frame(0.35, false), frame(0.7, false), frame(1, false), frame(1, true), frame(0.55, false), frame(0.2, false)]
  return { skin: { w, h, art } as Skin, ox, oy }
}
const LASH = seq([0, 1, 2, 3], 3)
const RECOIL = seq([4, 5], 3)

// Leech Seed's sprout, binding a body `w` wide and `h` tall: two vines
// spiralling up it (frames 0-2 growing), then pulsing as it drains (3-4).
const snare = (w: number, h: number): Skin => {
  const W = Math.ceil(w) + 4
  const H = Math.ceil(h) + 2
  const vine = (g: number, ph: number, color: string) => {
    const pts: string[] = []
    for (let i = 0; i <= 16; i++) {
      const t = (i / 16) * g
      const x = W / 2 + (W / 2 - 2) * Math.sin(t * Math.PI * 3 + ph)
      pts.push(`${x.toFixed(1)} ${(H - 1 - t * (H - 3)).toFixed(1)}`)
    }
    return `<path d="M${pts.join('L')}" stroke="${color}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`
  }
  const leaves = (g: number) =>
    [0.3, 0.6, 0.9]
      .filter(t => t <= g)
      .map((t, i) => `<ellipse cx="${(W / 2 + (i % 2 ? 4 : -4)).toFixed(1)}" cy="${(H - 1 - t * (H - 3)).toFixed(1)}" rx="2" ry="1" fill="#7bd35a"/>`)
      .join('')
  const art = [0.35, 0.7, 1, 1, 1].map((g, f) => vine(g, 0, f === 4 ? '#9cff7a' : '#2f8f3a') + vine(g, Math.PI, f === 3 ? '#9cff7a' : '#2f8f3a') + leaves(g))
  return { w: W, h: H, art }
}

// Frenzy Plant: gnarled roots bursting from the ground, `H` tall at full
// height. Frames 0-3 burst up, 4 sways, 5-6 sink back.
const roots = (H: number, seed: number): Skin => {
  const rand = rng(seed)
  const w = Math.round(H * 0.8)
  const spec = [0, 1, 2].map(i => ({
    x: w * (0.25 + i * 0.25) + (rand() - 0.5) * 4,
    h: H * (i === 1 ? 1 : 0.6 + rand() * 0.2),
    bend: (rand() - 0.5) * H * 0.5,
    w0: 4 + rand() * 3,
  }))
  const frame = (g: number, sway: number) =>
    spec
      .map(r => {
        const along = (t: number) => [r.x + (r.bend + sway) * t * t, H - t * r.h * g, (r.w0 / 2) * (1 - t * 0.85) + 0.4] as const
        const L: string[] = []
        const R: string[] = []
        for (let i = 0; i <= 5; i++) {
          const [cx, y, half] = along(i / 5)
          L.push(`${(cx - half).toFixed(1)} ${y.toFixed(1)}`)
          R.unshift(`${(cx + half).toFixed(1)} ${y.toFixed(1)}`)
        }
        const [tipX, tipY] = along(1)
        const thorns = [0.4, 0.7]
          .map(t => {
            const [cx, y, half] = along(t)
            return `<path d="M${(cx + half).toFixed(1)} ${y.toFixed(1)}l2 -2M${(cx - half).toFixed(1)} ${(y - 2).toFixed(1)}l-2 -1" stroke="#3e2a17"/>`
          })
          .join('')
        return (
          `<path d="M${L.join('L')}L${R.join('L')}Z" fill="#7a5230" stroke="#3e2a17"/>` +
          `<path d="M${r.x.toFixed(1)} ${H}Q${(r.x + (r.bend + sway) * 0.3).toFixed(1)} ${(H - r.h * g * 0.5).toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)}" stroke="#a8794a" stroke-width=".8" fill="none"/>` +
          thorns +
          `<ellipse cx="${tipX.toFixed(1)}" cy="${(tipY - 1).toFixed(1)}" rx="3" ry="1.5" fill="#3f9f3f"/>`
        )
      })
      .join('')
  return { w, h: H, art: [frame(0.25, 0), frame(0.5, 0), frame(0.8, 0), frame(1, 0), frame(1, 2), frame(0.55, 0), frame(0.2, 0)] }
}
const ROOT_UP = seq([0, 1, 2, 3], 3)
const ROOT_SWAY = seq([3, 4], 9)
const ROOT_DOWN = seq([5, 6], 4)
// The small roots along the way use fewer frames: there are many of them at once.
const SPROUT_UP = seq([1, 3], 4)
const SPROUT_DOWN = seq([5], 6)
const ROOT_S = roots(16, 5)
const ROOT_L = roots(40, 9)

// Skins built once per load.
const cache = new Map<string, Skin>()
const once = (key: string, make: () => Skin) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!)
const flashOf = (mon: string, color: string, op = 0.9) => once(`${mon}${color}${op}`, () => tinted(scaled(skin(mon), K[mon]!), color, op))

export const grassFight = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const span = clamp(W * 0.42, 190, 330)

  // ---- The meadow -----------------------------------------------------------
  const blue = st.add(sky(W, '#5fb4ff', '#d8f2ff', 0.22), 0)
  blue.once(seq([0, 1, 2, 3], 12))
  const sunny = st.add(veil(W, '#fff3b0', 0.2), 0)
  const sun = st.add(SUN_RAYS, W - 16 - SUN_C, STAGE_H - SUN_RAYS.h - 2)
  const clouds = [0.12, 0.45, 0.8].map(f => st.add(cloud(Math.round(st.between(22, 36)), '#ffffff', 0.5), W * f, st.between(30, 36)))
  const land = st.add(hills(W, Math.floor(rand() * 1e6), '#5fae4a', '#8fd0a0'), 0)
  land.once(seq([0, 1, 2, 3], 12))
  const lawn = st.add(grass(W, Math.floor(rand() * 1e6), '#6cc04a', '#3d7a30'), 0, 0)
  lawn.showAt(0, 0)
  const FLOWERS = ['#ff7eb3', '#ffd23f', '#ffffff', '#c58bff', '#ff8a5c'].map(flower)
  const blooms = Array.from({ length: Math.round(W / 45) }, (_, i) => {
    const f = st.add(FLOWERS[i % FLOWERS.length]!, st.between(4, W - 8), 0)
    f.waitUntil(st.between(0, 1.5))
    f.once(seq([0, 1, 2], 14))
    return f
  })
  const flutterers = BUTTERFLY.map(b => st.add(b, st.between(10, W - 10), st.between(16, 32)))

  const [lLine, rLine] = rand() < 0.5 ? [BULBA, CHIKO] : [CHIKO, BULBA]
  const big = (name: string, side: Face | { x: number }) => st.big(name, K[name]!, side)
  let L = big(lLine[0]!, -1)
  let R = big(rLine[0]!, 1)

  const other = (m: Mon) => (m === L ? R : L)
  const toward = (m: Mon): Face => (m === L ? 1 : -1)
  const home = (m: Mon) => (m === L ? mid - span / 2 : mid + span / 2)
  const idleA = (m: Mon) => A(m, 'idle')
  const frame0 = (m: Mon) => SP[m.mon]!.anim.idle![0]!
  const pose0 = (m: Mon): Anim => ({ seq: [frame0(m)], ticks: [60] })
  const front = (m: Mon) => m.cx + m.face * (m.body + 1)
  const mouthAlt = (m: Mon) => m.alt + m.head * 0.62
  const isBulba = (m: Mon) => BULBA.includes(m.mon)
  // Where its leaves fly from: Bulbasaur's line from the bulb, Chikorita's from its head leaf.
  const leafFrom = (m: Mon) => ({ x: m.cx + m.face * m.body * (isBulba(m) ? 0.1 : 0.4), alt: m.alt + m.head * (isBulba(m) ? 0.8 : 0.85) })
  const room = (m: Mon) => Math.max(0, m === L ? m.cx - m.body - 10 : W - 10 - (m.cx + m.body))
  const settle = () => {
    const t = Math.max(L.at, R.at)
    for (const m of [L, R]) if (m.at < t) m.hold(idleA(m), t - m.at)
    return t
  }
  // Back to their marks when the fight has pushed them about.
  const recentre = () => {
    for (const m of [L, R]) {
      if (Math.abs(m.cx - home(m)) > 14) goC(m, home(m), 70, A(m, 'walk'), 1.4, 0, toward(m))
      m.turnTo(toward(m))
    }
    settle()
  }

  // ---- Effects ------------------------------------------------------------

  const boom = (s: Skin, cx: number, alt: number, at: number) => {
    const p = st.add(s, cx - s.w / 2, Math.max(-s.h * 0.25, alt - s.h / 2))
    p.waitUntil(at)
    p.once(BOOM)
    p.hide()
  }
  // A few leaves torn loose at (cx, alt), fluttering down.
  const shred = (cx: number, alt: number, at: number, n = 4) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(i % 2 ? LEAF : BIG_LEAF, cx + st.between(-6, 6), alt)
      p.waitUntil(at)
      const dx = st.between(-22, 22)
      p.glide(p.x + dx * 0.4, alt + st.between(2, 8), 0.25, loop(4, 4))
      p.glide(p.x + dx, 0, st.between(0.7, 1.1), loop(4, 6))
      p.hold(still, 0.3)
      p.hide()
    }
  }
  const dust = (cx: number, at: number) => {
    const p = st.add(DUST, cx - DUST.w / 2, 0)
    p.waitUntil(at)
    p.glide(p.x, 3, 0.6, PUFF_OUT)
    p.hide()
  }
  // A flash over `m` as a blow lands at `at` (white unless `color`), then a shove back.
  const flinch = (m: Mon, at: number, push: number, dir: Face, color = '#ffffff', flashes = 2) => {
    m.hold(idleA(m), Math.max(0, at - m.at))
    const ov = st.add(flashOf(m.mon, color), m.x, m.alt)
    ov.turnTo(m.face)
    for (let k = 0; k < flashes; k++) {
      ov.showAt(at + k * 0.12, frame0(m))
      ov.showAt(at + k * 0.12 + 0.06, -1)
    }
    ov.waitUntil(at + flashes * 0.12)
    m.hold(pose0(m), 0.2)
    if (push && room(m) > 0) m.moveTo(m.x + dir * Math.min(push, room(m)), 110, pose0(m), 1, 0, m.face)
  }
  // A projectile from centre (x, alt) to (toX, toAlt), weaving by `wave` px; resolves to its arrival.
  const fly = (s: Skin, x: number, alt: number, toX: number, toAlt: number, at: number, speed: number, a: Anim, wave = 0) => {
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.waitUntil(at)
    const secs = Math.hypot(toX - x, toAlt - alt) / speed
    const steps = wave ? 3 : 1
    for (let i = 1; i <= steps; i++) {
      const f = i / steps
      const off = i < steps ? (i % 2 ? wave : -wave) : 0
      p.glide(x + (toX - x) * f - s.w / 2, alt + (toAlt - alt) * f + off - s.h / 2, secs / steps, a)
    }
    p.hide()
    return p.at
  }
  // Hops clear of something passing at `pass`.
  const dodge = (X: Mon, pass: number, height = 12) => {
    X.hold(idleA(X), Math.max(0, pass - 0.3 - X.at))
    X.hop(idleA(X), height, 0.55)
  }

  // ---- Moves ----------------------------------------------------------------

  // Razor Leaf: a volley of spinning leaves from the head leaf (or bulb).
  const razorLeaf = (S: Mon, X: Mon, hit: boolean, n = 3) => {
    const dir = toward(S)
    S.once(A(S, 'shoot'))
    const at = S.at - 0.2
    const from = leafFrom(S)
    let land = Infinity
    for (let i = 0; i < n; i++) {
      const toAlt = X.head * (0.35 + 0.4 * ((i * 0.37) % 1))
      const toX = hit ? X.cx - dir * X.body * 0.4 : X.cx + dir * (W + 30)
      const t = fly(i % 3 === 2 ? BIG_LEAF : LEAF, from.x, from.alt, toX, toAlt, at + i * 0.1, 210, loop(4, 2), 3)
      if (hit) {
        boom(POP_S, toX, toAlt, t)
        land = Math.min(land, t)
      }
    }
    if (hit) {
      flinch(X, land, 10, dir, '#ffffff', Math.min(n, 4))
      shred(X.cx, X.head * 0.5, land + 0.1, 3)
    } else dodge(X, at + Math.abs(X.cx - from.x) / 210)
    S.hold(idleA(S), 0.4)
  }
  // Vine Whip: two vines lash out from the body and crack against the foe.
  const vineWhip = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S)
    const mx = S.cx + dir * S.body * (isBulba(S) ? 0.15 : 0.45)
    const ma = S.alt + S.head * (isBulba(S) ? 0.55 : 0.7)
    const tx = hit ? X.cx - dir * X.body * 0.3 : X.cx - dir * (X.body + 6)
    const ta = X.head * 0.55
    const V = vines(Math.abs(tx - mx), ma - ta)
    S.hold(A(S, 'charge'), 0.3)
    const p = st.add(V.skin, dir === 1 ? mx - V.ox : mx - (V.skin.w - V.ox), ma - (V.skin.h - V.oy))
    p.turnTo(dir)
    p.waitUntil(S.at)
    p.once(LASH)
    const crack = p.at
    p.hold(seq([3, 2], 4), 0.25)
    p.once(RECOIL)
    p.hide()
    S.hold(A(S, 'shoot'), p.at - S.at)
    if (hit) {
      st.spark(tx, ta, crack)
      flinch(X, crack, 12, dir, '#ffffff', 3)
    } else {
      // It ducks back: the vines crack on empty air.
      X.hold(idleA(X), Math.max(0, crack - 0.35 - X.at))
      X.moveTo(X.x + dir * Math.min(14, room(X)), 120, A(X, 'walk'), 2, 0, X.face)
    }
    S.hold(idleA(S), 0.3)
  }
  // Tackle (or Take Down, harder and with recoil): a charge into the foe and back.
  const tackle = (S: Mon, X: Mon, hit: boolean, takeDown = false) => {
    const dir = toward(S)
    const back = S.cx
    S.hold(idleA(S), 0.2)
    const contact = X.cx - dir * (X.body + S.body * 0.6)
    goC(S, hit ? contact : contact - dir * 10, takeDown ? 300 : 250, A(S, 'walk'), 3, 0, dir)
    S.once(A(S, 'attack'), 1.3)
    const t = S.at - 0.2
    if (hit) {
      st.spark(X.cx - dir * X.body * 0.6, X.head * 0.55, t, takeDown)
      flinch(X, t, takeDown ? 26 : 14, dir)
      if (takeDown) flinch(S, S.at, 0, dir, '#ffffff', 1)
    } else {
      X.hold(idleA(X), Math.max(0, t - 0.4 - X.at))
      X.hop(idleA(X), 3, 0.3, X.x + dir * Math.min(16, room(X)))
    }
    goC(S, back, 150, A(S, 'walk'), 1.8, 0, dir)
    S.hold(idleA(S), 0.3)
  }
  // Leech Seed: a seed lobbed at the foe's feet sprouts round it and drains it.
  const leechSeed = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S)
    S.once(A(S, 'shoot'))
    const from = leafFrom(S)
    const toX = hit ? X.cx : X.cx + dir * (X.body + 18)
    const p = st.add(SEED, from.x - 2, from.alt)
    p.waitUntil(S.at - 0.15)
    p.glide((from.x + toX) / 2 - 2, 40, 0.35, loop(2, 6))
    p.glide(toX - 2, 0, 0.35, loop(2, 6))
    p.hide()
    const land = p.at
    if (!hit) {
      // It hops aside; the seed sprouts in the grass, harmless.
      dodge(X, land, 8)
      const b = st.add(snare(8, 8), toX - 6, 0)
      b.waitUntil(land)
      b.once(seq([0, 1, 2], 6))
      b.hold(seq([2], 60), 0.8)
      b.hide()
      S.hold(idleA(S), Math.max(0, land - S.at) + 0.3)
      return
    }
    const sn = snare(X.body * 1.8, X.head * 0.8)
    const b = st.add(sn, X.cx - sn.w / 2, 0)
    b.waitUntil(land)
    b.once(seq([0, 1, 2], 5))
    b.hold(seq([3, 4], 8), 1.6)
    b.hide()
    X.hold(idleA(X), Math.max(0, land - X.at))
    // Drained: it flickers green while little orbs float back to the seeder.
    const ov = st.add(flashOf(X.mon, '#7fdc5a', 0.7), X.x, X.alt)
    ov.turnTo(X.face)
    for (let t = land + 0.3, i = 0; t < land + 1.9; t += 0.1, i++) ov.showAt(t, i % 2 ? -1 : frame0(X))
    ov.showAt(land + 1.9, -1)
    ov.waitUntil(land + 1.9)
    X.hold(pose0(X), 1.9)
    for (let i = 0; i < 4; i++) {
      const o = st.add(DRAIN, X.cx - DRAIN.w / 2, X.head * 0.5)
      o.waitUntil(land + 0.4 + i * 0.3)
      o.glide((X.cx + S.cx) / 2 - DRAIN.w / 2, X.head * 0.5 + 10, 0.35, loop(3, 4))
      o.glide(S.cx - DRAIN.w / 2, S.head * 0.5, 0.35, loop(3, 4))
      o.hide()
    }
    S.hold(idleA(S), Math.max(0, land + 1.9 - S.at))
    const glow = st.add(flashOf(S.mon, '#b8ff8a', 0.5), S.x, S.alt)
    glow.turnTo(S.face)
    glow.waitUntil(land + 1.9)
    glow.hold(seq([frame0(S)], 60), 0.3)
    glow.hide()
    S.hold(idleA(S), 0.4)
  }
  // Sleep Powder: a cloud of blue spores; the foe dozes, then a Razor Leaf
  // volley wakes it rudely.
  const sleepPowder = (S: Mon, X: Mon) => {
    S.hold(A(S, 'charge'), 0.5)
    const from = leafFrom(S)
    for (let i = 0; i < 3; i++) {
      const p = st.add(i ? SPORE_DOTS : SPORES, from.x - 6, from.alt - 3)
      p.waitUntil(S.at + i * 0.15)
      p.glide(X.cx - 6 + st.between(-4, 4), X.head * 0.55, 0.9, i ? loop(2, 6) : PUFF_OUT)
      p.hold(i ? loop(2, 6) : seq([3], 60), 0.4)
      p.hide()
    }
    const asleep = S.at + 1
    S.hold(idleA(S), 1.2)
    X.hold(idleA(X), Math.max(0, asleep - X.at))
    for (let i = 0; i < 3; i++) st.pop(Z, X, asleep + 0.1 + i * 0.45, 0.8, still, 7, (i - 1) * 3)
    X.hold(pose0(X), 0.6)
    X.hop(pose0(X), 1, 0.4)
    X.hold(pose0(X), 0.5)
    razorLeaf(S, X, true, 5)
    // Wide awake, and cross about it.
    X.hop(idleA(X), 6, 0.35)
    X.hop(idleA(X), 6, 0.35)
  }
  // Body Slam: a great leap that comes down on the foe.
  const bodySlam = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S)
    const back = S.cx
    S.hold(A(S, 'charge'), 0.4)
    const to = hit ? X.cx - dir * X.body * 0.5 : X.cx - dir * (X.body + S.body + 4)
    S.hop(A(S, 'walk'), 16, 0.6, to - S.w / 2)
    dust(S.cx, S.at)
    if (hit) {
      boom(POP_M, X.cx, X.head * 0.4, S.at)
      flinch(X, S.at, 24, dir, '#ffffff', 3)
      dust(X.cx + dir * 6, X.at)
    } else {
      X.hold(idleA(X), Math.max(0, S.at - 0.45 - X.at))
      X.moveTo(X.x + dir * Math.min(22, room(X)), 140, A(X, 'walk'), 2, 0, X.face)
    }
    S.hold(idleA(S), 0.3)
    S.hop(A(S, 'walk'), 10, 0.5, back - S.w / 2)
    S.turnTo(dir)
    S.hold(idleA(S), 0.3)
  }
  // Magical Leaf: glowing leaves float up, then turn and home in; never misses.
  const magicalLeaf = (S: Mon, X: Mon) => {
    const dir = toward(S)
    S.once(A(S, 'shoot'))
    const from = leafFrom(S)
    let land = Infinity
    for (let i = 0; i < 5; i++) {
      const p = st.add(MAGIC_LEAF, from.x - 4, from.alt - 4)
      p.waitUntil(S.at - 0.2 + i * 0.08)
      p.glide(from.x - 4 + dir * (6 + i * 6) + st.between(-3, 3), clamp(from.alt + 2 + (i % 3) * 3, 0, 39), 0.4, loop(4, 3))
      p.hold(loop(4, 3), 0.2 + (4 - i) * 0.05)
      const tA = X.head * (0.35 + i * 0.08)
      p.glide(X.cx - dir * X.body * 0.3 - 4, tA - 4, 0.35, loop(4, 3))
      p.hide()
      boom(POP_S, X.cx - dir * X.body * 0.3, tA, p.at)
      land = Math.min(land, p.at)
    }
    flinch(X, land, 12, dir, '#ffd6f0', 4)
    S.hold(idleA(S), Math.max(0, land - S.at) + 0.3)
  }
  // Frenzy Plant: roots burst up along the ground toward the foe, and great
  // ones erupt beneath it and throw it up. `full` is the finisher.
  const frenzyPlant = (S: Mon, X: Mon, hit: boolean, full = false) => {
    const dir = toward(S)
    S.hold(A(S, 'charge'), 0.8)
    S.once(A(S, 'shoot'))
    const t0 = S.at - 0.2
    const start = front(S) + dir * 6
    const end = hit ? X.cx : X.cx - dir * (X.body + 14)
    const n = Math.max(2, Math.floor(Math.abs(end - start) / 16))
    for (let i = 0; i < n; i++) {
      const x = start + ((end - start) * i) / n
      const r = st.add(ROOT_S, x - ROOT_S.w / 2, 0)
      r.waitUntil(t0 + i * 0.08)
      r.once(SPROUT_UP)
      r.hold(seq([3], 60), 0.3)
      r.once(SPROUT_DOWN)
      r.hide()
    }
    const at = t0 + n * 0.08
    const great = st.add(ROOT_L, end - ROOT_L.w / 2, 0)
    great.waitUntil(at)
    great.once(ROOT_UP)
    great.hold(ROOT_SWAY, full ? 1.6 : 0.9)
    great.once(ROOT_DOWN)
    great.hide()
    for (let i = 0; i < 5; i++) {
      const d = st.add(DIRT, end, 0)
      d.waitUntil(at)
      const dx = st.between(-20, 20)
      d.glide(end + dx * 0.5, st.between(6, 14), 0.2, still)
      d.glide(end + dx, 0, 0.35, still)
      d.hold(still, 0.3)
      d.hide()
    }
    if (hit) {
      X.hold(idleA(X), Math.max(0, at + 0.1 - X.at))
      flinch(X, at + 0.1, 0, dir, '#ffffff', full ? 4 : 2)
      // Thrown up on the roots, and down hard.
      const fx = X.x + dir * Math.min(full ? 30 : 18, room(X))
      X.glide(X.x, full ? 12 : 7, 0.25, pose0(X))
      X.glide(fx, 0, 0.35, pose0(X))
      dust(X.cx, X.at)
      boom(POP_M, X.cx, 4, X.at)
    } else {
      X.hold(idleA(X), Math.max(0, at - 0.3 - X.at))
      X.moveTo(X.x + dir * Math.min(20, room(X)), 120, A(X, 'walk'), 2, 0, X.face)
    }
    S.hold(idleA(S), Math.max(0, great.at - S.at - 0.6))
  }
  // Petal Dance: it spins in a whirl of petals, then the storm streams at the foe.
  const petalDance = (S: Mon, X: Mon, hit: boolean, full = false) => {
    const dir = toward(S)
    const spin = SP[S.mon]!.anim.spin ? A(S, 'spin') : A(S, 'charge')
    const n = full ? 14 : 10
    const whirl = 1.4
    const t0 = S.at
    S.hold(spin, whirl + 0.4, 1.5)
    S.turnTo(dir)
    let land = Infinity
    const cy = S.head * 0.5
    for (let i = 0; i < n; i++) {
      const p = st.add(PETALS[i % PETALS.length]!, S.cx, cy)
      p.waitUntil(t0)
      const ph = (i / n) * Math.PI * 2
      for (let k = 1; k <= 10; k++) {
        const a = ph + k * 0.65
        const rx = S.body + 6 + (k % 3)
        p.glide(S.cx + Math.cos(a) * rx - 2, clamp(cy + Math.sin(a) * (S.head * 0.45), 0, 44), whirl / 10, loop(4, 3))
      }
      // The storm: out in a wave toward the foe.
      p.waitUntil(t0 + whirl + i * 0.05)
      const toX = hit ? X.cx + st.between(-X.body, X.body) * 0.6 : X.cx + dir * (W * 0.6)
      const toA = clamp(X.head * st.between(0.2, 0.9), 0, 44)
      const mx = (p.cx + toX) / 2
      p.glide(mx - 2, clamp(toA + (i % 2 ? 10 : -6), 0, 44), 0.3, loop(4, 3))
      p.glide(toX - 2, toA, 0.3, loop(4, 3))
      if (hit) land = Math.min(land, p.at)
      p.glide(toX + dir * st.between(4, 16) - 2, 0, 0.6, loop(4, 5))
      p.hold(still, 0.4)
      p.hide()
    }
    if (hit) {
      flinch(X, land, full ? 30 : 16, dir, '#ffc1dc', full ? 6 : 4)
      if (full) boom(POP_L, X.cx, X.head * 0.5, land + 0.3)
    } else dodge(X, t0 + whirl + 0.3, 14)
    S.hold(idleA(S), 0.4)
  }
  // Sunny Day for Solar Beam: the sky brightens and the sun blazes in the
  // corner while it lasts.
  let sunFrom = -1
  const sunUp = (at: number) => {
    sunny.waitUntil(at)
    sunny.once(seq([0, 1, 2, 3], 6))
    sunFrom = at
  }
  const sunDown = (at: number) => {
    sunny.hold(seq([3], 60), Math.max(0, at - sunny.at))
    sunny.once(seq([2, 1, 0], 6))
    sunny.hide()
    sun.waitUntil(sunFrom)
    sun.hold(loop(3, 8), Math.max(0, at - sun.at))
    sun.hide()
  }
  // Light gathers to the flower on its back.
  const gather = (S: Mon, at: number, secs: number) => {
    const fx = S.cx - S.face * S.body * 0.1
    const fa = S.alt + S.head * 0.85
    const g = st.add(FLOWER_GLOW, fx - FLOWER_GLOW.w / 2, fa - FLOWER_GLOW.h / 2)
    g.waitUntil(at)
    g.hold(loop(3, 4), secs)
    g.hide()
    for (let i = 0; i < 7; i++) {
      const m = st.add(MOTE, fx + st.between(-40, 40), st.between(20, 44))
      m.waitUntil(at + (i * secs) / 8)
      m.glide(fx - 2, fa - 2, 0.45, loop(2, 4))
      m.hide()
    }
  }
  const STEPS = 10
  const solarBeam = (S: Mon, X: Mon, hit: boolean) => {
    const dir = toward(S)
    const at = S.at
    sunUp(at)
    S.hold(A(S, 'charge'), 1.4)
    gather(S, at, 1.4)
    const x0 = front(S)
    const x1 = hit ? X.cx - dir * X.body * 0.3 : dir === 1 ? W + 4 : -4
    const G = Math.max(20, Math.abs(x1 - x0))
    const alt = mouthAlt(S) - 6.5
    const b = st.add(beam(G, STEPS, '#fff3a0', '#c8f07a'), dir === 1 ? x0 : x0 - G, alt)
    b.turnTo(dir)
    b.waitUntil(S.at)
    S.once(A(S, 'shoot'))
    b.once(seq(Array.from({ length: STEPS }, (_, i) => i * 2), 1))
    const land = b.at
    b.hold(seq([(STEPS - 1) * 2, (STEPS - 1) * 2 + 1], 3), 1)
    b.hide()
    S.hold(A(S, 'shoot'), Math.max(0, b.at - S.at))
    if (hit) {
      boom(POP_L, X.cx - dir * X.body * 0.3, mouthAlt(S), land)
      flinch(X, land, 0, dir, '#fff6a0', 5)
      X.moveTo(X.x + dir * Math.min(26, room(X)), 40, pose0(X), 1, 0, X.face)
      shred(X.cx, X.head * 0.6, land + 0.4, 4)
    } else {
      // It leaps over the beam as it passes beneath.
      X.hold(idleA(X), Math.max(0, land - 0.25 - X.at))
      X.hop(idleA(X), 14, 1.1)
    }
    sunDown(b.at)
    S.hold(idleA(S), 0.4)
  }

  // ---- Evolution ------------------------------------------------------------

  const evolve = (old: Mon, next: string): Mon => {
    const t0 = old.at
    const neu = big(next, { x: old.cx - (SP[next]!.w * K[next]!) / 2 })
    neu.turnTo(old.face)
    const was = st.add(flashOf(old.mon, '#ffffff', 1), old.x, 0)
    const will = st.add(flashOf(next, '#ffffff', 1), neu.x, 0)
    was.turnTo(old.face)
    will.turnTo(old.face)
    old.hide()
    // Leaves and petals swirl up round it as it changes.
    for (let i = 0; i < 6; i++) {
      const p = st.add(i % 2 ? LEAF : PETALS[i % 3]!, old.cx + st.between(-old.body - 6, old.body + 6), 0)
      p.waitUntil(t0 + i * 0.3)
      p.glide(p.x + st.between(-6, 6), 40, 1.3, loop(4, 4))
      p.hide()
    }
    const t = morph(was, will, t0, frame0(old), SP[next]!.anim.idle![0]!)
    neu.waitUntil(t)
    st.spark(neu.cx, neu.head * 0.6, t, true)
    for (let i = 0; i < 4; i++) {
      const p = st.add(MOTE, neu.cx + st.between(-neu.body - 6, neu.body + 6), st.between(4, neu.head + 2))
      p.waitUntil(t + i * 0.12)
      p.hold(loop(2, 6), 0.5)
      p.hide()
    }
    neu.hold(idleA(neu), 0.8)
    return neu
  }

  // ---- The fight -----------------------------------------------------------

  goC(L, home(L), 42, A(L, 'walk'))
  goC(R, home(R), 42, A(R, 'walk'))
  settle()
  for (const m of [L, R]) {
    m.hold(idleA(m), 0.4)
    m.hop(idleA(m), 4)
    m.hold(idleA(m), 0.4)
  }

  // A round of `n` exchanges: each attacker picks from its stage's moves; in
  // the first two, each side shows its signature (the first in its list).
  type Move = (S: Mon, X: Mon, hit: boolean) => void
  const round = (n: number, moves: (m: Mon) => Move[]) => {
    let lastS = L
    for (let i = 0; i < n; i++) {
      settle()
      const S = i === 0 ? (rand() < 0.5 ? L : R) : i === 1 ? other(lastS) : rand() < 0.5 ? L : R
      lastS = S
      const list = moves(S)
      const move = i < 2 ? list[0]! : list[Math.floor(rand() * list.length)]!
      move(S, other(S), rand() < 0.75)
      settle()
      for (const m of [L, R]) m.hold(idleA(m), st.between(0.3, 0.6))
      recentre()
    }
    settle()
    for (const m of [L, R]) m.hold(idleA(m), 0.4)
  }

  // Stage 1: Vine Whip, Leech Seed and Razor Leaf.
  round(3, m => (isBulba(m) ? [vineWhip, leechSeed, tackle] : [(S, X, hit) => razorLeaf(S, X, hit), tackle, vineWhip]))
  L = evolve(L, lLine[1]!)
  R = evolve(R, rLine[1]!)

  // Stage 2: Sleep Powder and Take Down against Body Slam and Magical Leaf.
  round(3, m =>
    isBulba(m)
      ? [(S, X) => sleepPowder(S, X), (S, X, hit) => tackle(S, X, hit, true), (S, X, hit) => razorLeaf(S, X, hit, 4), vineWhip]
      : [bodySlam, (S, X) => magicalLeaf(S, X), bodySlam, (S, X, hit) => razorLeaf(S, X, hit, 4)],
  )
  L = evolve(L, lLine[2]!)
  R = evolve(R, rLine[2]!)

  // Stage 3: Frenzy Plant and Solar Beam against Petal Dance and Solar Beam.
  round(3, m => (isBulba(m) ? [(S, X, hit) => frenzyPlant(S, X, hit), solarBeam] : [(S, X, hit) => petalDance(S, X, hit), solarBeam, bodySlam]))

  // The finisher.
  const winner = rand() < 0.5 ? L : R
  const loser = other(winner)
  if (rand() < 0.5) {
    // Both pour everything into a Solar Beam; the beams meet and push; one breaks through.
    const t = settle()
    sunUp(t)
    for (const m of [L, R]) {
      m.hold(A(m, 'charge'), 1.6)
      gather(m, t, 1.6)
    }
    for (const m of [L, R]) m.once(A(m, 'shoot'))
    const at = settle()
    const x0 = front(L)
    const x1 = front(R)
    const G = Math.max(40, x1 - x0)
    const S2 = 24
    const alt = (mouthAlt(L) + mouthAlt(R)) / 2 - 6.5
    const bL = st.add(beam(G, S2, '#fff3a0', '#c8f07a'), x0, alt)
    const bR = st.add(beam(G, S2, '#fff3a0', '#9fe060'), x1 - G, alt)
    bR.turnTo(-1)
    const orb = st.add(CLASH, x0 + G / 2 - CLASH.w / 2, alt + 6.5 - CLASH.h / 2)
    const dur = 3
    let p = 0.5
    const goal = winner === L ? 0.88 : 0.12
    for (let tt = 0, i = 0; tt < dur; tt += 0.05, i++) {
      // A tug of war that swings, then the winner's beam drives through.
      const pull = tt < dur * 0.6 ? Math.sin(i * 0.35) * 0.012 + (rand() - 0.5) * 0.03 : (goal - p) * 0.12
      p = clamp(p + pull, 0.12, 0.88)
      const kL = clamp(Math.round(p * S2), 1, S2)
      const kR = clamp(Math.round((1 - p) * S2), 1, S2)
      bL.showAt(at + tt, (kL - 1) * 2 + (i % 2))
      bR.showAt(at + tt, (kR - 1) * 2 + ((i + 1) % 2))
      orb.showAt(at + tt, i % 3)
      orb.glide(x0 + G * p - CLASH.w / 2, orb.alt, 0.05)
      if (i % 10 === 5) st.spark(x0 + G * p, alt + 6.5 + st.between(-4, 4), at + tt)
    }
    const end = at + dur
    for (const b of [bL, bR, orb]) {
      b.waitUntil(end)
      b.hide()
    }
    // The winner's beam floods over the loser.
    const flood = st.add(beam(G, 1, '#fff3a0', '#c8f07a'), x0, alt)
    if (winner === R) flood.turnTo(-1)
    flood.waitUntil(end)
    flood.hold(loop(2, 3), 0.6)
    flood.hide()
    boom(POP_L, loser.cx, loser.head * 0.5, end)
    boom(POP_M, loser.cx + st.between(-8, 8), loser.head * 0.3, end + 0.25)
    for (const m of [L, R]) m.hold(A(m, 'shoot'), Math.max(0, end - m.at))
    flinch(loser, end, 0, toward(winner), '#fff6a0', 6)
    loser.moveTo(loser.x + toward(winner) * Math.min(30, room(loser)), 50, pose0(loser), 1, 0, loser.face)
    shred(loser.cx, loser.head * 0.6, end + 0.3, 6)
    sunDown(end + 0.8)
  } else if (isBulba(winner)) frenzyPlant(winner, loser, true, true)
  else petalDance(winner, loser, true, true)

  // The loser, dizzy, trudges off; the winner celebrates among the flowers.
  settle()
  // Dizzy stars round its head (kept inside the strip, however tall it is).
  const dizzy = st.add(STARS, loser.cx - STARS.w / 2, Math.min(loser.head - 2, STAGE_H - STARS.h))
  dizzy.waitUntil(loser.at)
  dizzy.hold(loop(4, 6), 2)
  dizzy.hide()
  loser.hold(pose0(loser), 2)
  const away: Face = loser === L ? -1 : 1
  loser.moveTo(away === 1 ? W + 6 : -loser.w - 6, 45, A(loser, 'walk'), 0.8)
  loser.hide()
  winner.hold(idleA(winner), 0.6)
  if (SP[winner.mon]!.anim.spin) winner.hold(A(winner, 'spin'), 1.2, 1.4)
  else winner.hold(A(winner, 'charge'), 1.2)
  winner.turnTo(toward(winner))
  for (let i = 0; i < 6; i++) {
    const p = st.add(i % 2 ? PETALS[i % 3]! : MOTE, winner.cx + st.between(-24, 24), st.between(6, 30))
    p.waitUntil(winner.at - 1 + i * 0.15)
    p.glide(p.x, p.alt + 8, 0.8, loop(2, 6))
    p.hide()
  }
  winner.hop(idleA(winner), 5)
  winner.hop(idleA(winner), 5)
  winner.hold(idleA(winner), Math.max(0, loser.at - winner.at - 3))
  winner.moveTo(away === 1 ? -winner.w - 6 : W + 6, 50, A(winner, 'walk'))
  winner.hide()

  // The meadow all through: drifting clouds and butterflies, pollen on the breeze.
  const endT = Math.max(L.at, R.at)
  for (const c of clouds) {
    c.showAt(0, 0)
    c.glide(c.x + 30, c.alt, endT)
    c.hide()
  }
  for (const b of flutterers) {
    for (let t = 0; t < endT - 1; ) {
      const secs = st.between(1.2, 2.4)
      b.glide(clamp(b.x + st.between(-40, 40), 0, W - 5), st.between(14, 40), secs, loop(2, 5))
      t += secs
    }
    b.hide()
  }
  for (let t = 0.5; t < endT - 3; t += st.between(0.5, 1.1)) {
    const p = st.add(POLLEN, st.between(0, W), st.between(4, 30))
    p.waitUntil(t)
    p.glide(p.x + st.between(20, 50), p.alt + st.between(4, 12), st.between(2, 3), loop(2, 20))
    p.hide()
  }
  for (const f of blooms) {
    f.hold(seq([2], 60), Math.max(0, endT - 0.8 - f.at))
    f.once(seq([1, 0], 10))
    f.hide()
  }
  lawn.waitUntil(endT)
  lawn.hide()
  land.hold(seq([3], 60), Math.max(0, endT - 1 - land.at))
  land.once(seq([2, 1, 0], 10))
  land.hide()
  blue.hold(seq([3], 60), Math.max(0, endT - 0.6 - blue.at))
  blue.once(seq([2, 1, 0], 10))
  blue.hide()
  return st.done()
}
