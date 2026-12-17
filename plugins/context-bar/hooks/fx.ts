// Effects and scenery the scenes draw with: fire (balls, jets, rings,
// explosions, the Fire Blast 大), psychic energy (orbs, beams, barriers,
// rocks), smoke and dust, and backdrops (sky, sun, hills, grass, flowers,
// bunting). Each is a Skin: frames of SVG in a w × h box standing on its
// bottom edge. Fire is drawn as pixel heat maps, so it stays in the sprites'
// pixel style while flickering, licking and fading like flame.
import { SP, STAGE_H, pix, rng, type Anim, type Skin } from './actor'

export const loop = (n: number, ticks: number, from = 0): Anim => ({ seq: Array.from({ length: n }, (_, i) => from + i), ticks: [ticks] })
export const still: Anim = { seq: [0], ticks: [60] }
export const seq = (frames: number[], ticks: number): Anim => ({ seq: frames, ticks: [ticks] })

export const rect = (w: number, h: number, fill: string, op: number) =>
  `<rect width="${w}" height="${h}" fill="${fill}" fill-opacity="${op}"/>`

// A tint over the whole strip in `n` steps from faint to `max`.
export const veil = (w: number, fill: string, max: number, n = 4): Skin => ({
  w,
  h: STAGE_H,
  art: Array.from({ length: n }, (_, i) => rect(w, STAGE_H, fill, +((max * (i + 1)) / n).toFixed(3))),
})

// A skin drawn `s` times larger.
export const scaled = (sk: Skin, s: number): Skin => ({
  w: Math.round(sk.w * s),
  h: Math.round(sk.h * s),
  art: sk.art.map(a => `<g transform="scale(${s})">${a}</g>`),
})

// Each frame of a skin, and the same frames in `n` steps of fading: frame
// i + k·len is frame i at opacity 1 - k/n.
export const fading = (sk: Skin, n = 3): Skin => ({
  ...sk,
  art: Array.from({ length: n + 1 }, (_, k) => sk.art.map(a => (k ? `<g opacity="${(1 - k / (n + 1)).toFixed(2)}">${a}</g>` : a))).flat(),
})

// Pixel lettering: 'X' in `fg` with a 1px `ol` ring around it, so it reads on any background.
export const outlined = (rows: readonly string[], fg: string, ol: string): Skin => {
  const h = rows.length + 2
  const w = Math.max(...rows.map(r => r.length)) + 2
  const on = (x: number, y: number) => rows[y - 1]?.[x - 1] === 'X'
  const out = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      if (on(x, y)) return 'X'
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (on(x + dx, y + dy)) return 'k'
      return '.'
    }).join(''),
  )
  return { w, h, art: [pix(out, { X: fg, k: ol })] }
}

// Lettering at twice the pixel size, for what must read from afar (counts, GO!).
export const bigText = (rows: readonly string[], fg = '#ffffff', ol = '#202020') => scaled(outlined(rows, fg, ol), 2)

// A sprite with a soft 1px halo in `color` behind every frame: each frame drawn
// once recoloured with thick square-capped strokes, then itself on top. For a
// dark sprite on a dark background, or a psychic aura.
export const glow = (mon: string, color: string, op = 0.55, s = 1): Skin => {
  const sp = SP[mon]!
  const sk: Skin = {
    w: sp.w,
    h: sp.h,
    art: sp.art.map(
      a => `<g opacity="${op}" stroke-width="3" stroke-linecap="square">${a.replace(/stroke="#[0-9a-f]{6}"/g, `stroke="${color}"`)}</g>${a}`,
    ),
  }
  return s === 1 ? sk : scaled(sk, s)
}

// A sprite's frames in one flat colour (a hit flash, an afterimage), at opacity `op`.
export const tinted = (sk: Skin, color: string, op = 1): Skin => ({
  ...sk,
  art: sk.art.map(a => `<g opacity="${op}">${a.replace(/stroke="#[0-9a-f]{6}"/g, `stroke="${color}"`)}</g>`),
})

// ---- Fire ---------------------------------------------------------------

// Hottest to coolest: white core, yellow, orange, red, ember; then smoke.
const HEAT = ['#fffbe6', '#fff1a8', '#ffd23f', '#ffa21f', '#ff6a1f', '#e0391a', '#a3200f']
const palette = (heat: string[], s: string, S: string): Record<string, string> => ({ ...Object.fromEntries(heat.map((c, i) => [String(i), c])), s, S })
const PAL = palette(HEAT, '#5f5a58', '#8a8480')
// The same heat maps in other elements: water (white foam to deep blue, with
// spray for smoke), electricity (white to amber, crackling white), sunlight
// (white to leaf green, a pale haze).
export const WATER = palette(['#ffffff', '#e6fbff', '#b8f0ff', '#7fd8ff', '#4fb4f0', '#2f86d8', '#1e5fb0'], '#d8f4ff', '#a8e4ff')
export const VOLT = palette(['#ffffff', '#fffbd0', '#fff36b', '#ffe02e', '#ffc400', '#f0a000', '#b87800'], '#fffbe0', '#fff3a0')
export const SOLAR = palette(['#ffffff', '#fffde0', '#fff6a8', '#f2f08a', '#c8f07a', '#8fd860', '#5fb040'], '#fffbe0', '#e8ffd0')
const heatChar = (h: number) =>
  h > 0.86 ? '0' : h > 0.72 ? '1' : h > 0.58 ? '2' : h > 0.45 ? '3' : h > 0.32 ? '4' : h > 0.2 ? '5' : h > 0.1 ? '6' : '.'

// A grid of heat (0..1, or 's'/'S' for smoke) as pixel art, each cell `px` pixels square.
const heatArt = (w: number, h: number, at: (x: number, y: number) => number | string, px = 1, pal = PAL) => {
  const rows = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const v = at(x, y)
      return typeof v === 'string' ? v : heatChar(v)
    }).join(''),
  )
  const art = pix(rows, pal)
  return px === 1 ? art : `<g transform="scale(${px})">${art}</g>`
}

const halo = (cx: number, cy: number, rx: number, ry: number, op = 0.18, color = '#ff7a1a') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" fill-opacity="${op}"/>`

// A fireball flying right: a white-hot head, tongues of flame licking back
// from it in a wave, stray embers behind. `n` flicker frames.
export const fireball = (r: number, tail: number, seed: number, n = 4): Skin => {
  const rand = rng(seed)
  const w = Math.round(tail + 2 * r + 3)
  const h = Math.round(2 * r + 5)
  const cy = (h - 1) / 2
  const hx = w - r - 2
  const art = Array.from({ length: n }, (_, f) => {
    const ph = f * 1.9
    return (
      halo(hx + 0.5, h / 2, r * 2, r * 1.6) +
      heatArt(w, h, (x, y) => {
        const noise = rand() * 0.28
        const dx = x - hx
        const dy = y - cy
        if (dx >= 0) {
          const d = Math.hypot(dx, dy) / (r + 0.6)
          return d > 1 ? 0 : 1.05 - d * 0.8 + noise - 0.12
        }
        const a = -dx / tail
        if (a > 1) return 0
        const wave = Math.sin(a * 7 + ph) * a * r * 0.6
        const wid = (r + 0.6) * (1 - a * 0.75)
        const v = Math.abs(dy - wave) / wid
        if (v > 1) return rand() < 0.05 * (1 - a) ? 0.25 : 0
        return (1 - a * 0.85) * (1 - v * v) * 1.1 + noise - 0.14
      })
    )
  })
  return { w, h, art }
}

// A cone of flame from a mouth: narrow and white-hot at the mouth, widening,
// orange then red, breaking into puffs of smoke at its tip. It points `deg`
// degrees below horizontal (to the right; flip the actor for left). Frames
// 0-2 grow it out, 3-5 flicker at full length. Drawn in 2px blocks. `ox`/`oy`
// is where the mouth sits in the skin.
export const flameJet = (L: number, H: number, deg: number, seed: number, pal = PAL) => {
  const px = 2
  const rand = rng(seed)
  const th = (deg * Math.PI) / 180
  const c = Math.cos(th)
  const s = Math.sin(th)
  const Lc = Math.ceil(L / px)
  const Hc = Math.ceil(H / px)
  const pts = [[0, -Hc / 2], [0, Hc / 2], [Lc, -Hc / 2], [Lc, Hc / 2]].map(([u, v]) => [u! * c - v! * s, u! * s + v! * c])
  const minX = Math.floor(Math.min(...pts.map(p => p[0]!)))
  const minY = Math.floor(Math.min(...pts.map(p => p[1]!)))
  const w = Math.ceil(Math.max(...pts.map(p => p[0]!))) - minX + 1
  const h = Math.ceil(Math.max(...pts.map(p => p[1]!))) - minY + 1
  const frame = (len: number, ph: number) =>
    heatArt(
      w,
      h,
      (gx, gy) => {
        const x = gx + minX
        const y = gy + minY
        const u = x * c + y * s
        const v = -x * s + y * c
        const a = u / len
        if (a < 0 || a > 1.08) return 0
        const half = (Hc / 2) * (0.16 + 0.84 * Math.pow(Math.min(1, a), 0.7))
        const wave = Math.sin(a * 9 - ph) * half * 0.25
        const vv = Math.abs(v + wave) / half
        const noise = rand() * 0.32
        if (vv > 1) return a > 0.75 && rand() < 0.12 ? 's' : 0
        const heat = (1.15 - a * 0.8) * (1 - Math.pow(vv, 1.6)) + noise - 0.06
        if (a > 0.82 && heat < 0.22) return rand() < 0.5 ? 's' : rand() < 0.5 ? 'S' : 0
        return heat
      },
      px,
      pal,
    )
  const art = [0.3, 0.6, 0.85, 1, 1, 1].map((g, i) => frame(Lc * g, i * 1.7))
  return { skin: { w: w * px, h: h * px, art } as Skin, ox: -minX * px, oy: -minY * px + px / 2 }
}
export const JET_GROW = seq([0, 1, 2], 3)
export const JET_BURN = seq([3, 4, 5], 3)

// A burst of fire swelling out, then breaking up into smoke: frames 0-3
// fire, 4-5 smoke. Drawn in 2px blocks when large.
export const explosion = (r: number, seed: number, pal = PAL): Skin => {
  const px = r > 8 ? 2 : 1
  const R = Math.ceil(r / px)
  const n = 2 * R + 3
  const rand = rng(seed)
  const art = [0.35, 0.6, 0.85, 1, 1.05, 1.1].map((g, f) =>
    heatArt(
      n,
      n,
      (x, y) => {
        const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (R * g + 0.5)
        const noise = rand() * 0.35
        if (d > 1) return 0
        if (f >= 4) {
          // Smoke billows out from the middle as the fire dies.
          if (d < (f === 4 ? 0.5 : 0.75)) return rand() < 0.6 ? 's' : 'S'
          const heat = (1 - d) * 0.6 + noise - 0.15 - (f - 4) * 0.2
          return heat > 0.12 ? heat : rand() < 0.3 ? 'S' : 0
        }
        return (1.1 - d * 0.85) * (1 - f * 0.05) + noise - 0.12
      },
      px,
      pal,
    ),
  )
  return { w: n * px, h: n * px, art }
}
export const BOOM = seq([0, 1, 2, 3, 4, 5], 4)

// Fire Blast: the five-pointed blaze shaped like 大, flickering.
const DAI = [
  '......XX......',
  '......XX......',
  '......XX......',
  'XXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXX',
  '......XX......',
  '.....XXXX.....',
  '....XX..XX....',
  '...XX....XX...',
  '..XX......XX..',
  '.XX........XX.',
  'XX..........XX',
]
export const fireBlast = (seed: number, px = 2): Skin => {
  const rand = rng(seed)
  const w = DAI[0]!.length + 4
  const h = DAI.length + 4
  const on = (x: number, y: number) => DAI[y - 2]?.[x - 2] === 'X'
  const art = [0, 1, 2].map(() =>
    heatArt(
      w,
      h,
      (x, y) => {
        if (on(x, y)) return 0.55 + rand() * 0.45 + (x === 8 || x === 9 ? 0.15 : 0)
        let near = 0
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (on(x + dx, y + dy)) near++
        if (near) return 0.15 + rand() * 0.25
        // Tongues licking up off the top edges.
        if (on(x, y + 2) && rand() < 0.35) return 0.2 + rand() * 0.2
        return 0
      },
      px,
    ),
  )
  return { w: w * px, h: h * px, art: art.map(a => halo((w * px) / 2, (h * px) / 2, w * px * 0.55, h * px * 0.52, 0.2) + a) }
}

// A wheel of fire around a body `R` px in radius: flame tongues streaming back
// from its rim, turning a little each frame (Flame Wheel).
export const flameRing = (R: number, seed: number): Skin => {
  const rand = rng(seed)
  const n = Math.ceil(2 * R + 10)
  const c = (n - 1) / 2
  const art = [0, 1, 2, 3].map(f =>
    halo(c + 0.5, c + 0.5, R + 4, R + 4, 0.15) +
    heatArt(n, n, (x, y) => {
      const dx = x - c
      const dy = y - c
      const d = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)
      const tongue = 2.2 + Math.sin(ang * 5 - f * 1.4) * 2 + rand() * 1.5
      if (d < R - 1.5 || d > R + tongue) return 0
      const t = (d - (R - 1.5)) / (tongue + 1.5)
      return 1.05 - t * 0.9 + rand() * 0.25 - 0.1
    }),
  )
  return { w: n, h: n, art }
}

// A wisp of smoke or dust: three puffs swelling and thinning over four frames.
export const puff = (r: number, color = '#8a8480', seed = 1): Skin => {
  const rand = rng(seed)
  const n = Math.ceil(r * 4)
  const blobs = [0, 1, 2].map(() => [n / 2 + (rand() - 0.5) * r * 1.6, n / 2 + (rand() - 0.5) * r, 0.6 + rand() * 0.5])
  const art = [0.5, 0.8, 1, 1.15].map(
    (g, f) =>
      `<g fill="${color}" fill-opacity="${(0.55 - f * 0.12).toFixed(2)}">` +
      blobs.map(([x, y, k]) => `<circle cx="${x!.toFixed(1)}" cy="${y!.toFixed(1)}" r="${(r * g * k!).toFixed(1)}"/>`).join('') +
      '</g>',
  )
  return { w: n, h: n, art }
}
export const PUFF_OUT = seq([0, 1, 2, 3], 7)

// ---- Psychic energy -----------------------------------------------------

// A glowing ball: white core, `mid` around it, `edge` outside, crackling with
// `spark` pixels around its rim; it pulses.
export const energyOrb = (r: number, mid: string, edge: string, spark: string, seed: number, core = '#ffffff'): Skin => {
  const rand = rng(seed)
  const n = 2 * r + 5
  const c = (n - 1) / 2
  const art = [0, 1, 2].map(f => {
    const rr = r - (f === 1 ? 0.8 : 0)
    return (
      halo(c + 0.5, c + 0.5, r + 2.5, r + 2.5, 0.22, edge) +
      pix(
        Array.from({ length: n }, (_, y) =>
          Array.from({ length: n }, (_, x) => {
            const d = Math.hypot(x - c, y - c)
            if (d <= rr * 0.45) return 'w'
            if (d <= rr * 0.8) return 'm'
            if (d <= rr + 0.2) return 'e'
            return d <= rr + 2.4 && rand() < 0.16 ? 's' : '.'
          }).join(''),
        ),
        { w: core, m: mid, e: edge, s: spark },
      )
    )
  })
  return { w: n, h: n, art }
}

// A beam from its left end, `steps` lengths up to `max` px, two flickers each:
// frame 2·(i-1)+k is length i·max/steps, flicker k. A soft outer glow, a
// bright band, a white core, and rings travelling along it.
export const beam = (max: number, steps: number, mid: string, edge: string): Skin => {
  const h = 13
  const art: string[] = []
  for (let i = 1; i <= steps; i++) {
    const l = Math.round((max * i) / steps)
    for (let k = 0; k < 2; k++) {
      const rings = Array.from({ length: Math.floor(l / 14) }, (_, j) => 6 + j * 14 + k * 7)
        .filter(x => x < l - 3)
        .map(x => `<ellipse cx="${x}" cy="6.5" rx="2" ry="${k ? 6 : 5}" stroke="${mid}"/>`)
        .join('')
      art.push(
        `<rect y="${k ? 1 : 2}" width="${l}" height="${k ? 11 : 9}" fill="${edge}" fill-opacity=".3"/>` +
          `<rect y="4" width="${l}" height="5" fill="${mid}"/>` +
          `<rect y="${k ? 5 : 6}" width="${l}" height="${k ? 3 : 1}" fill="#ffffff"/>` +
          rings,
      )
    }
  }
  return { w: max, h, art }
}

// A shimmering hexagonal barrier, tall as the strip: it flashes up, holds and
// ripples (frames 0 appear, 1-2 hold, 3 struck).
export const barrier = (color = '#7fe0ff'): Skin => {
  const w = 18
  const h = STAGE_H - 4
  const hex = (inset: number, sw: number, fo: number) => {
    const pts = [[w / 2, inset], [w - inset, h * 0.22], [w - inset, h * 0.78], [w / 2, h - inset], [inset, h * 0.78], [inset, h * 0.22]]
    return `<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="${color}" fill-opacity="${fo}" stroke="${color}" stroke-width="${sw}"/>`
  }
  const cells = (o: number) =>
    Array.from({ length: 5 }, (_, i) => `<path d="M3 ${o + i * 8}.5H${w - 3}" stroke="#ffffff" stroke-opacity=".35"/>`).join('')
  return {
    w,
    h,
    art: [hex(6, 1, 0.08), hex(1, 1, 0.16) + cells(6), hex(1, 1, 0.2) + cells(10), hex(1, 2, 0.35) + cells(8)],
  }
}

// A rock, and the same rock held in a psychic glow.
export const rock = (seed: number, glowColor = '#7fd4ff'): Skin => {
  const rand = rng(seed)
  const rows = ['..ddd..', '.dmmmd.', 'dmlmmmd', 'dmmmlmd', 'dmmmmmd', '.ddddd.'].map(r =>
    r.replace(/m/g, () => (rand() < 0.2 ? 'l' : 'm')),
  )
  const pal = { d: '#5b4c3e', m: '#8a7660', l: '#b39d80' }
  const art = pix(rows, pal)
  const held = `<g opacity=".7" stroke-width="3" stroke-linecap="square">${pix(rows, { d: glowColor, m: glowColor, l: glowColor })}</g>${art}`
  return { w: 7, h: 6, art: [art, held] }
}

export const SHARD: Skin = { w: 2, h: 2, art: [pix(['dm', 'md'], { d: '#5b4c3e', m: '#8a7660' })] }

// A four-pointed twinkle.
export const twinkle = (color = '#ffffff'): Skin => ({
  w: 5,
  h: 5,
  art: [pix(['..X..', '..X..', 'XXWXX', '..X..', '..X..'], { X: color, W: '#ffffff' }), pix(['.....', '..X..', '.XWX.', '..X..', '.....'], { X: color, W: '#ffffff' })],
})

// ---- Scenery ------------------------------------------------------------

// A sky of vertical gradient bands (top colour fading to `bottom`), fading
// in over four frames up to opacity `max`.
export const sky = (w: number, top: string, bottom: string, max: number): Skin => {
  const bands = 8
  const mix = (a: string, b: string, t: number) => {
    const p = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
    const [x, y] = [p(a), p(b)]
    return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')
  }
  const bh = STAGE_H / bands
  const body = Array.from({ length: bands }, (_, i) => `<rect y="${(i * bh).toFixed(1)}" width="${w}" height="${(bh + 0.5).toFixed(1)}" fill="${mix(top, bottom, i / (bands - 1))}"/>`).join('')
  return { w, h: STAGE_H, art: [1, 2, 3, 4].map(k => `<g opacity="${((max * k) / 4).toFixed(3)}">${body}</g>`) }
}

// The sun half set on the horizon, with a soft glow; fading in over four frames.
export const sun = (r: number, color = '#ffd27a'): Skin => {
  const w = r * 4
  const h = r * 2
  const body = halo(w / 2, h, r * 2, r * 1.6, 0.25, color) + `<path d="M${w / 2 - r} ${h}A${r} ${r} 0 0 1 ${w / 2 + r} ${h}Z" fill="${color}"/>`
  return { w, h, art: [1, 2, 3, 4].map(k => `<g opacity="${(k / 4).toFixed(2)}">${body}</g>`) }
}

// A soft cloud.
export const cloud = (w: number, color = '#ffffff', op = 0.6): Skin => {
  const h = Math.round(w * 0.4)
  return {
    w,
    h,
    art: [
      `<g fill="${color}" fill-opacity="${op}"><ellipse cx="${w * 0.3}" cy="${h * 0.65}" rx="${w * 0.28}" ry="${h * 0.35}"/><ellipse cx="${w * 0.55}" cy="${h * 0.45}" rx="${w * 0.3}" ry="${h * 0.45}"/><ellipse cx="${w * 0.75}" cy="${h * 0.68}" rx="${w * 0.24}" ry="${h * 0.32}"/></g>`,
    ],
  }
}

// Hills (or mesas) along the bottom of the strip, two layers, fading in.
export const hills = (w: number, seed: number, near: string, far: string, mesa = false): Skin => {
  const rand = rng(seed)
  const ridge = (base: number, amp: number, step: number) => {
    let d = `M0 ${STAGE_H}`
    for (let x = 0; x <= w + step; x += step) {
      const y = base - rand() * amp
      d += mesa ? `L${x} ${y.toFixed(0)}L${x + step * 0.7} ${y.toFixed(0)}` : `L${x} ${y.toFixed(1)}`
    }
    return `${d}L${w} ${STAGE_H}Z`
  }
  const body = `<path d="${ridge(STAGE_H - 22, 12, mesa ? 46 : 34)}" fill="${far}" fill-opacity=".35"/><path d="${ridge(STAGE_H - 10, 8, mesa ? 38 : 26)}" fill="${near}" fill-opacity=".45"/>`
  return { w, h: STAGE_H, art: [1, 2, 3, 4].map(k => `<g opacity="${(k / 4).toFixed(2)}">${body}</g>`) }
}

// Grass tufts and pebbles scattered along the ground.
export const grass = (w: number, seed: number, color = '#5fae4a', dark = '#3d7a30'): Skin => {
  const rand = rng(seed)
  let d = ''
  let e = ''
  for (let x = 2; x < w - 4; x += 6 + rand() * 18) {
    const X = Math.round(x)
    if (rand() < 0.75) {
      d += `M${X} 3.5h1M${X + 2} 2.5h1M${X + 1} 1.5h1M${X + 3} 3.5h1`
      e += `M${X} 4.5h5`
    } else e += `M${X} 4.5h2`
  }
  return { w, h: 5, art: [`<path stroke="${color}" d="${d}"/><path stroke="${dark}" d="${e}"/>`] }
}

// A flower: sprout, bud, bloom (frames 0-2), its petals `color`.
export const flower = (color: string): Skin => {
  const pal = { g: '#4f9a3c', p: color, y: '#ffe14d' }
  return {
    w: 5,
    h: 7,
    art: [
      pix(['.....', '.....', '.....', '.....', '..g..', '.gg..', '..g..'], pal),
      pix(['.....', '.....', '..p..', '..g..', '..g..', '.gg..', '..g..'], pal),
      pix(['.p.p.', 'ppypp', '.p.p.', '..g..', '.gg..', '..gg.', '..g..'], pal),
    ],
  }
}

export const PETAL: Skin = {
  w: 3,
  h: 2,
  art: [pix(['pp.', '.pp'], { p: '#ffb7d0' }), pix(['.p.', 'ppp'], { p: '#ffc9dc' })],
}

// A string of pennants across the top of the strip, two colours alternating.
export const bunting = (w: number, a: string, b: string): Skin => {
  let flags = ''
  for (let x = 4, i = 0; x < w - 8; x += 10, i++) {
    const y = 2 + Math.sin((x / w) * Math.PI) * 4
    flags += `<path d="M${x} ${y.toFixed(1)}l6 0l-3 6z" fill="${i % 2 ? a : b}"/>`
  }
  const sag = `<path d="M0 2Q${w / 2} 10 ${w} 2" stroke="#d0d0d0" stroke-opacity=".7"/>`
  return { w, h: 10, art: [sag + flags] }
}

export const confetti = (color: string): Skin => ({ w: 2, h: 2, art: [`<rect width="2" height="1" fill="${color}"/>`, `<rect width="1" height="2" fill="${color}"/>`] })

// A crack in the ground, spreading over three frames.
export const CRACK: Skin = {
  w: 21,
  h: 4,
  art: [
    pix(['.....................', '.....................', '.........kkk.........', '..........k..........'], { k: '#3b2a1e' }),
    pix(['.....................', '.......k.....k.......', '....kkk.kkkkk.kk.....', '.........k...........'], { k: '#3b2a1e' }),
    pix(['..k...........k......', '...kk.k.....kk..kk...', 'kkk..k.kkkkk...k.kkkk', '.........k......k....'], { k: '#3b2a1e' }),
  ],
}
