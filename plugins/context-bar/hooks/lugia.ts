// Scene 15: Lugia calms the legendary birds, after the Shamouti Islands of
// the second film. Over a wild sea with three islands on the horizon (one
// iced over, one under a thunderhead, one a smoking volcano), Articuno,
// Zapdos and Moltres fight for the sky, each with its moves from the games:
//   Articuno: Ice Beam, Blizzard (a band of snow sweeping the strip) and
//     Sheer Cold (the foe locked in a block of ice that shatters).
//   Zapdos: Thunderbolt, Thunder (charged, then a bolt from the sky) and
//     Drill Peck (a spinning dive).
//   Moltres: Flamethrower, Fire Spin (a ring of fire round the foe) and Heat
//     Wave (scorching ripples across the strip).
// Their beams meet midair; the weather goes wild and the sea churns. Then
// the sea glows and swells, and Lugia rises from it in a burst of spray. As
// the birds charge up again it fires Aeroblast into the sky; the shockwave
// throws them apart and holds them in a psychic glow. Lugia sings: notes
// ripple out, the storm clears to gold, and each bird flies home to its own
// island. Lugia cries once and dives back into a calm sea.
import { STAGE_H, pix, rng, skin, type Actor, type Anim, type Episode, type Face, type Skin } from './actor'
import {
  BOOM, JET_BURN, JET_GROW, VOLT, WATER, beam, explosion, fading, flameJet, flameRing, loop, puff, scaled, seq, sky, still, tinted, veil,
} from './fx'
import { Stage, clamp, lastOf, mouthOf, type Mon } from './kit'

const WL = 11 // the sea's surface, px above the bottom of the strip
const HORIZON = 21 // the far horizon
// Drawn this size, to fit the strip.
const K: Record<string, number> = { lugia: 0.72, articuno: 0.6, zapdos: 0.68, moltres: 0.6 }
// How high each bird hovers.
const ALT = { articuno: 10, zapdos: 12, moltres: 10 }

// ---- Props ------------------------------------------------------------------

const FLAKE: Skin = { w: 3, h: 3, art: [pix(['.w.', 'wbw', '.w.'], { w: '#ffffff', b: '#cfefff' }), pix(['w.w', '.b.', 'w.w'], { w: '#ffffff', b: '#cfefff' })] }
const SNOW: Skin = { w: 1, h: 1, art: ['<rect width="1" height="1" fill="#ffffff" fill-opacity=".8"/>'] }
const EMBER: Skin = { w: 2, h: 2, art: ['<rect width="2" height="2" fill="#ffb347"/>', '<rect width="2" height="2" fill="#ff6a1f"/>', '<rect width="1" height="1" fill="#ffd23f"/>'] }
const DROP: Skin = { w: 1, h: 2, art: [pix(['w', 'b'], { w: '#ffffff', b: '#a8e4ff' })] }
const SHARD: Skin = { w: 3, h: 3, art: [pix(['.w.', 'wbw', '.b.'], { w: '#ffffff', b: '#9fdcff' }), pix(['w..', '.b.', '..w'], { w: '#ffffff', b: '#9fdcff' })] }
const note = (color: string): Skin => ({ w: 5, h: 7, art: [pix(['..XX.', '..X.X', '..X..', '..X..', 'XXX..', 'XXX..', '.X...'], { X: color })] })
const NOTES = ['#bfe3ff', '#ffffff', '#ffe9a8', '#c9b8ff'].map(note)
const ICE_BURST = explosion(6, 3, WATER)
const STEAM = explosion(9, 7, WATER)
const ZAP = explosion(6, 5, VOLT)
const BIG_ZAP = explosion(8, 9, VOLT)
const FIRE_HIT = explosion(6, 11)
const BIG_BOOM = explosion(12, 13)
const SPLASH = explosion(14, 17, WATER)
const SMOKE = puff(5, '#6f6a66', 3)
const MIST = puff(7, '#dff4ff', 19)

// The three islands on the horizon: ice, storm and fire.
const ICE_ISLE: Skin = {
  w: 40,
  h: 12,
  art: [
    '<path d="M0 12L6 6L11 8L17 2L23 7L28 4L34 9L40 12Z" fill="#9cc4dc" fill-opacity=".7"/>' +
      '<path d="M14 5L17 2L20 5L18 4L17 5ZM26 5L28 4L30 6Z" fill="#ffffff" fill-opacity=".9"/>',
  ],
}
// Under its thunderhead (frames 0-1, the second lit by a flash), then clear (2).
const STORM_ISLE: Skin = {
  w: 36,
  h: 22,
  art: [0, 1, 2].map(
    f =>
      '<path d="M0 22L5 17L9 19L14 13L19 18L24 15L30 19L36 22Z" fill="#3a4250" fill-opacity=".75"/>' +
      (f < 2 ? `<g fill="#2a2f3c" fill-opacity="${f ? 0.75 : 0.6}"><ellipse cx="12" cy="5" rx="9" ry="4"/><ellipse cx="22" cy="4" rx="10" ry="4"/></g>` : '') +
      (f === 1 ? '<path d="M17 8L15 11L18 11L16 15" stroke="#fff6a0"/>' : ''),
  ),
}
const FIRE_ISLE: Skin = {
  w: 40,
  h: 16,
  art: [0, 1].map(
    f =>
      `<ellipse cx="20" cy="4" rx="${f ? 7 : 5}" ry="3" fill="#ff7a2a" fill-opacity=".35"/>` +
      '<path d="M0 16L12 6L17 4L23 4L28 6L40 16Z" fill="#4a2a24" fill-opacity=".8"/>' +
      `<path d="M17 4.5h6" stroke="${f ? '#ffd23f' : '#ff6a1f'}"/><path d="M19 6l-1 4M22 6l1 3" stroke="#ff6a1f" stroke-opacity=".7"/>`,
  ),
}
// Heat haze shimmering over the fire island's side.
const HAZE: Skin = {
  w: 36,
  h: 14,
  art: [0, 1, 2].map(f => {
    let d = ''
    for (let r = 0; r < 4; r++) {
      const y = 2 + r * 3.5
      d += `M0 ${y.toFixed(1)}`
      for (let x = 4; x <= 36; x += 4) d += `L${x} ${(y + Math.sin(x / 5 + f * 2 + r) * 1.2).toFixed(1)}`
    }
    return `<path d="${d}" stroke="#ffb36b" stroke-opacity=".28" shape-rendering="auto"/>`
  }),
}

// The far sea in bands: frames 0-1 stormy, 2-3 golden (and fainter copies).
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
    return `${bands}<path d="M0 ${top}.5h${w}" stroke="#e6fbff" stroke-opacity=".3"/><path d="${lines}" stroke="${glint}" stroke-opacity=".55"/>`
  }
  const STORM = ['#3c5878', '#334e6e', '#2a4462', '#223a56', '#1a304a']
  const GOLD = ['#e8a868', '#c88a6a', '#a07070', '#7a5e78', '#56507a']
  return fading({ w, h: STAGE_H, art: [body(STORM, '#cfe0ff', 0), body(STORM, '#cfe0ff', 1), body(GOLD, '#fff0b0', 0), body(GOLD, '#fff0b0', 1)] })
}
// The near water, over everyone's lower edge: frames 0-2 rough and dark,
// 3-5 calm and golden (and fainter copies).
const FRONT_N = 6
const seaFront = (w: number): Skin => {
  const h = WL + 3
  const frame = (fill: string, line: string, op: number, ph: number, amp: number) => {
    let d = `M-2 ${Math.round(3 + Math.sin(ph) * amp)}`
    const step = w > 900 ? 6 : 4
    for (let x = step; x <= w + step; x += step) d += `L${x} ${Math.round(3 + Math.sin(x / 9 + ph) * amp + Math.sin(x / 23 - ph) * amp * 0.5)}`
    return `<path d="${d}L${w + 4} ${h + 2}L-2 ${h + 2}Z" fill="${fill}" fill-opacity="${op}" stroke="${line}" stroke-opacity=".75" shape-rendering="auto"/>`
  }
  const set = (fill: string, line: string, op: number, amp: number) => [0, 2.1, 4.2].map(ph => frame(fill, line, op, ph, amp))
  return fading({ w, h, art: [...set('#1a3048', '#e8f4ff', 0.6, 2.4), ...set('#6a5a8a', '#ffe0a0', 0.42, 0.9)] })
}
const fadeIn = (f: number, n: number) => seq([f + 3 * n, f + 2 * n, f + n, f], 10)
const fadeOut = (f: number, n: number) => seq([f + n, f + 2 * n, f + 3 * n], 8)

// Rain streaks, falling in three frames.
const rain = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  // Capped, so a very wide strip still leaves room for the cast.
  const drops = Array.from({ length: Math.min(Math.ceil(w / 8), 100) }, () => [Math.round(rand() * w), rand() * STAGE_H] as const)
  const art = [0, 1, 2].map(
    f =>
      `<path d="${drops.map(([x, y]) => `M${x} ${Math.round((y + f * 16) % STAGE_H)}l-2 6`).join('')}" stroke="#b8cff0" stroke-opacity=".4" shape-rendering="auto"/>`,
  )
  return { w, h: STAGE_H, art }
}
// A fork of lightning from the top of the strip down to the horizon.
const farBolt = (seed: number): Skin => {
  const rand = rng(seed)
  const h = STAGE_H - HORIZON + 2
  const art = [0, 1].map(() => {
    let x = 7
    let d = 'M7 0'
    for (let y = 4; y <= h; y += 4) {
      x = clamp(x + (rand() - 0.5) * 7, 2, 12)
      d += `L${x.toFixed(0)} ${y}`
    }
    return `<path d="${d}" stroke="#9fc4ff" stroke-width="3" stroke-opacity=".5"/><path d="${d}" stroke="#ffffff"/>`
  })
  return { w: 15, h, art }
}

// A lightning bolt from (0, 0) to (dx, dy) (y down): jagged, glowing, three
// jitter frames. `ox`/`oy` is where its start sits in the skin.
const bolt = (dx: number, dy: number, seed: number, jag = 4) => {
  const rand = rng(seed)
  const pad = jag + 5
  const len = Math.max(1, Math.hypot(dx, dy))
  const n = Math.max(3, Math.round(len / 9))
  const [px, py] = [-dy / len, dx / len]
  const minX = Math.min(0, dx) - pad
  const minY = Math.min(0, dy) - pad
  const f = (v: number) => v.toFixed(1)
  const art = [0, 1, 2].map(() => {
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const j = i === 0 || i === n ? 0 : (rand() * 2 - 1) * jag
      return `${f((i / n) * dx + px * j - minX)} ${f((i / n) * dy + py * j - minY)}`
    })
    const d = 'M' + pts.join('L')
    return `<g stroke-linejoin="bevel"><path d="${d}" stroke="#ffe14d" stroke-opacity=".3" stroke-width="5"/><path d="${d}" stroke="#fff36b" stroke-width="2"/><path d="${d}" stroke="#ffffff"/></g>`
  })
  return { skin: { w: Math.ceil(Math.abs(dx) + 2 * pad), h: Math.ceil(Math.abs(dy) + 2 * pad), art } as Skin, ox: -minX, oy: -minY }
}
// Sparks crackling over a w × h box.
const crackle = (w: number, h: number, seed: number): Skin => {
  const rand = rng(seed)
  const art = [0, 1, 2].map(() => {
    let d = ''
    for (let i = 0; i < 4 + Math.round(w / 12); i++) {
      const x = Math.round(2 + rand() * (w - 6))
      const y = Math.round(2 + rand() * (h - 6))
      d += rand() < 0.5 ? `M${x} ${y}l2 2l-1 1l3 2` : `M${x} ${y + 4}l2 -2l1 2l2 -3`
    }
    return `<path d="${d}" stroke="#fff36b"/>`
  })
  return { w, h, art }
}
// Heat Wave: a crescent of shimmering heat travelling right (flip for left).
const HEAT: Skin = {
  w: 12,
  h: 36,
  art: [8, 10].map(
    b =>
      `<path d="M2 1Q${2 + b} 18 2 35" stroke="#ff8a2a" stroke-width="3" stroke-opacity=".35" fill="none"/><path d="M3 2Q${3 + b} 18 3 34" stroke="#ffd23f" stroke-opacity=".8" fill="none"/>`,
  ),
}
// Sheer Cold: a block of ice round a body w × h: forming (0), whole (1), cracked (2).
const iceBlock = (w: number, h: number): Skin => {
  const W = Math.ceil(w)
  const H = Math.ceil(h)
  const box = (top: number) =>
    `<path d="M1 ${H}L1 ${top + 3}L4 ${top}L${W - 4} ${top}L${W - 1} ${top + 3}L${W - 1} ${H}Z" fill="#cfefff" fill-opacity=".45" stroke="#ffffff" stroke-opacity=".9"/>` +
    `<path d="M4 ${top + 4}l4 -2M${W - 9} ${H - 4}l5 -4" stroke="#ffffff" stroke-opacity=".8"/>`
  return {
    w: W,
    h: H,
    art: [box(Math.round(H * 0.5)), box(0), box(0) + `<path d="M${W / 2} 1l-3 ${H / 3}l5 ${H / 4}l-4 ${H / 3}M${W / 2 - 3} ${H / 3}l-6 4" stroke="#5aa0d0"/>`],
  }
}
// A ring of sound or force spreading out: seven sizes, fainter as they grow.
const ring = (color: string, max: number): Skin => {
  const c = max + 1.5
  const art = Array.from({ length: 7 }, (_, i) => {
    const r = 3 + ((max - 3) * i) / 6
    return `<ellipse cx="${c}" cy="${c}" rx="${r.toFixed(1)}" ry="${(r * 0.8).toFixed(1)}" stroke="${color}" stroke-width="${i < 3 ? 2 : 1}" stroke-opacity="${(0.9 - i * 0.12).toFixed(2)}" shape-rendering="auto"/>`
  })
  return { w: 2 * c, h: 2 * c, art }
}
const SONG = ring('#cfe8ff', 26)
const SHOCK = ring('#ffffff', 40)
const SPREAD = seq([0, 1, 2, 3, 4, 5, 6], 4)
// Aeroblast: a beam of whirling air from Lugia's mouth, forward and up into
// the sky, growing (frames 0-2) and roaring (3-4). Its start, at the mouth, is
// (AB_X, h - AB_Y) in the skin.
const AB_LEN = 120
const AB_DEG = 13
const AB_X = 3
const AB_Y = 9
const AEROBLAST: Skin = (() => {
  const w = AB_LEN + AB_X + 2
  const h = Math.ceil(AB_LEN * Math.sin((AB_DEG * Math.PI) / 180)) + AB_Y + 8
  const frame = (len: number, ph: number) => {
    let rings = ''
    for (let x = 6 + ph * 3; x < len - 2; x += 9) rings += `<ellipse cx="${x}" cy="0" rx="1.5" ry="${(4.5 + Math.min(2, x / 30)).toFixed(1)}" stroke="#8fb8ff" stroke-opacity=".85"/>`
    const beam =
      `<path d="M0 -3L${len} -6V6L0 3Z" fill="#b8d4ff" fill-opacity=".35"/>` +
      `<path d="M0 -2L${len} -3.5V3.5L0 2Z" fill="#e8f2ff"/>` +
      `<rect y="-0.8" width="${len}" height="1.6" fill="#ffffff"/>` +
      rings +
      '<circle r="4" fill="#ffffff" fill-opacity=".55"/><circle r="2.2" fill="#ffffff"/>'
    return `<g transform="translate(${AB_X} ${h - AB_Y}) rotate(${-AB_DEG})" shape-rendering="auto">${beam}</g>`
  }
  return { w, h, art: [frame(AB_LEN / 3, 0), frame((AB_LEN * 2) / 3, 1), frame(AB_LEN, 0), frame(AB_LEN, 1), frame(AB_LEN, 2)] }
})()
// The sea glowing where Lugia will rise.
const GLOW: Skin = {
  w: 60,
  h: 12,
  art: [0.25, 0.45, 0.65].map(op => `<ellipse cx="30" cy="8" rx="28" ry="4" fill="#bfe8ff" fill-opacity="${op}"/><ellipse cx="30" cy="8" rx="14" ry="2" fill="#ffffff" fill-opacity="${op}"/>`),
}

// Skins built once per load.
const cache = new Map<string, Skin>()
const once = (key: string, make: () => Skin) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!)
const tintOf = (mon: string, color: string, op = 0.85) => once(`${mon}${color}${op}`, () => tinted(scaled(skin(mon), K[mon]!), color, op))

export const birdsCalmed = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const u = clamp(W * 0.8, 300, 700)
  let seed = Math.floor(rand() * 1e6)
  // Which side the ice island (and Articuno) is on.
  const s: Face = rand() < 0.5 ? -1 : 1

  // ---- The scenery and the cast, back to front --------------------------------

  const stormSky = st.add(sky(W, '#1e2638', '#5a7090', 0.34), 0)
  const goldSky = st.add(sky(W, '#ffb070', '#fff0c0', 0.28), 0)
  const dark = st.add(veil(W, '#0a1020', 0.42), 0)
  const iceIsle = st.add(ICE_ISLE, mid + s * u * 0.42 - ICE_ISLE.w / 2, HORIZON - 3)
  const stormIsle = st.add(STORM_ISLE, mid - STORM_ISLE.w / 2 + st.between(-20, 20), HORIZON - 3)
  const fireIsle = st.add(FIRE_ISLE, mid - s * u * 0.42 - FIRE_ISLE.w / 2, HORIZON - 3)
  const haze = st.add(HAZE, mid - s * u * 0.42 - HAZE.w / 2, HORIZON + 6)
  const back = st.add(seaBack(W, seed++), 0)
  const glow = st.add(GLOW, 0, WL - 8)

  const big = (name: string, side: Face) => st.big(name, K[name]!, side, name === 'lugia' ? -60 : ALT[name as keyof typeof ALT])
  const AR = big('articuno', s)
  const ZA = big('zapdos', 1)
  const MO = big('moltres', (-s) as Face)
  // Lugia waits under the sea; made now so the near water draws over it.
  const LU = big('lugia', 1)
  const front = st.add(seaFront(W), 0)
  const rainA = st.add(rain(W, seed++), 0)
  const birds = [AR, ZA, MO]

  // Where each bird holds the sky: first in a row, ice / storm / fire; once
  // Lugia rises, apart, with Lugia between Articuno and Zapdos.
  const home = new Map<Mon, number>([
    [AR, mid + s * u * 0.3],
    [ZA, mid],
    [MO, mid - s * u * 0.3],
  ])
  const lugiaX = mid + s * u * 0.06

  // ---- Helpers ---------------------------------------------------------------

  const walk = (m: Mon) => A(m, 'walk')
  const A = (m: Mon, name: string): Anim => {
    const sp = skin(m.mon) as unknown as { anim: Record<string, number[]>; ticks: Record<string, number[]> }
    return { seq: sp.anim[name]!, ticks: sp.ticks[name]! }
  }
  const pose = (m: Mon, name: string, i = -1): Anim => {
    const a = A(m, name)
    return { seq: [a.seq[i < 0 ? a.seq.length + i : i]!], ticks: [60] }
  }
  const frameOf = (m: Mon, name: string, i = 0) => A(m, name).seq[i]!
  const baseAlt = (m: Mon) => (m === LU ? 4 : ALT[m.mon as keyof typeof ALT])
  // Hovering in place for `secs`, wings beating, bobbing a pixel or two.
  const hover = (m: Mon, secs: number) => {
    const b = baseAlt(m)
    let left = secs
    let up = m.alt <= b
    while (left > 0.005) {
      const d = Math.min(0.4, left)
      m.glide(m.x, up ? b + 1.5 : b, d, walk(m))
      up = !up
      left -= d
    }
  }
  const wait = (m: Mon, t: number) => {
    if (t > m.at) hover(m, t - m.at)
  }
  const settle = (...ms: Mon[]) => {
    const list = ms.length ? ms : birds
    const t = Math.max(...list.map(m => m.at))
    for (const m of list) wait(m, t)
    return t
  }
  const faceTo = (m: Mon, x: number) => m.turnTo(x > m.cx ? 1 : -1)
  // The mouth on the pose a breath or beam is held in (the end of its shoot).
  const mouth = (m: Mon) => mouthOf(m, lastOf(m, 'shoot'))
  const chest = (m: Mon) => m.alt + m.head * 0.5
  const flyTo = (m: Mon, cx: number, speed = 60, alt = baseAlt(m)) => {
    const secs = Math.max(0.05, Math.hypot(cx - m.cx, alt - m.alt) / speed)
    m.glide(cx - m.w / 2, alt, secs, walk(m))
  }
  const boom = (sk: Skin, cx: number, alt: number, at: number) => {
    const p = st.add(sk, cx - sk.w / 2, Math.max(-sk.h * 0.25, alt - sk.h / 2))
    p.waitUntil(at)
    p.once(BOOM)
    p.hide()
  }
  // A coloured flicker over `m` from `at` for `secs`, on its hurt frame.
  const flash = (m: Mon, color: string, at: number, secs: number, rate = 0.08, op = 0.8) => {
    const ov = st.add(tintOf(m.mon, color, op), m.x, m.alt)
    ov.turnTo(m.face)
    const f = frameOf(m, 'hurt')
    for (let t = at, i = 0; t < at + secs - 1e-6; t += rate, i++) ov.showAt(t, i % 2 ? -1 : f)
    ov.showAt(at + secs, -1)
    ov.waitUntil(at + secs)
  }
  // Struck at `at`: the hurt frame, `color` flickering over it (none if
  // null), then shoved `push` px.
  const flinch = (m: Mon, at: number, push: number, dir: Face, color: string | null = '#ffffff', secs = 0.5) => {
    wait(m, at)
    if (color) flash(m, color, at, Math.min(secs, 0.5))
    m.hold(A(m, 'hurt'), secs)
    const cx = clamp(m.cx + dir * push, m.body + W * 0.07, W - m.body - W * 0.07)
    if (Math.abs(cx - m.cx) > 0.5) m.glide(cx - m.w / 2, m.alt, Math.abs(cx - m.cx) / 80, A(m, 'hurt'))
  }
  const nearest = (S: Mon) => birds.filter(m => m !== S).sort((a, b) => Math.abs(a.cx - S.cx) - Math.abs(b.cx - S.cx))[0]!
  // Back to their places in the sky.
  const regroup = (speed = 45) => {
    for (const m of birds) {
      if (Math.abs(m.cx - home.get(m)!) > 3 || Math.abs(m.alt - baseAlt(m)) > 2) flyTo(m, home.get(m)!, speed)
      faceTo(m, mid)
      if (m === ZA) ZA.turnTo(rand() < 0.5 ? 1 : -1)
    }
    settle()
  }
  const spray = (cx: number, at: number, n = 6, reach = 16, up = 12) => {
    for (let i = 0; i < n; i++) {
      const p = st.add(DROP, cx + st.between(-3, 3), WL - 1)
      p.waitUntil(at)
      const dx = st.between(-reach, reach)
      p.glide(cx + dx * 0.5, WL + st.between(up * 0.4, up), st.between(0.18, 0.28), still)
      p.glide(cx + dx, WL - 2, st.between(0.2, 0.34), still)
      p.hide()
    }
  }
  const smoke = (cx: number, alt: number, at: number) => {
    const p = st.add(SMOKE, cx - SMOKE.w / 2, alt)
    p.waitUntil(at)
    p.glide(p.x + st.between(-4, 4), Math.min(STAGE_H - SMOKE.h, alt + 8), 0.9, seq([0, 1, 2, 3], 14))
    p.hide()
  }
  const STEPS = 8
  // A beam from (x0, alt) to x1, growing out at `at` and lasting `secs`; resolves to its arrival.
  const beamAt = (x0: number, x1: number, alt: number, at: number, secs: number, mid_: string, edge: string) => {
    const dir: Face = x1 > x0 ? 1 : -1
    const G = Math.max(8, Math.abs(x1 - x0))
    const b = st.add(beam(G, STEPS, mid_, edge), dir === 1 ? x0 : x0 - G, alt - 6.5)
    b.turnTo(dir)
    b.waitUntil(at)
    b.once(seq(Array.from({ length: STEPS }, (_, i) => i * 2), 1))
    const land = b.at
    b.hold(seq([(STEPS - 1) * 2, (STEPS - 1) * 2 + 1], 3), secs)
    b.hide()
    return land
  }
  // A bolt from (x, alt) to (tx, ta), crackling from `at` for `secs`.
  const zapLine = (x: number, alt: number, tx: number, ta: number, at: number, secs: number) => {
    const B = bolt(tx - x, alt - ta, seed++)
    const p = st.add(B.skin, x - B.ox, alt - (B.skin.h - B.oy))
    p.waitUntil(at)
    p.hold(loop(3, 3), secs)
    p.hide()
  }
  const jet = (mx: number, ma: number, dir: Face, len: number, deg: number, at: number, secs: number) => {
    const J = flameJet(len, 12, deg, seed++)
    const p = st.add(J.skin, dir === 1 ? mx - J.ox : mx - (J.skin.w - J.ox), ma - (J.skin.h - J.oy))
    p.turnTo(dir)
    p.waitUntil(at)
    p.once(JET_GROW)
    p.hold(JET_BURN, secs)
    p.hide()
    return at + 0.15
  }
  const veilPulse = (v: Actor, at: number, hold = 0.2) => {
    v.waitUntil(at)
    v.once(seq([0, 1, 2, 3], 3))
    v.hold(seq([3], 60), hold)
    v.once(seq([2, 1, 0], 4))
    v.hide()
  }
  const whiteFlash = st.add(veil(W, '#ffffff', 0.35), 0)
  const coldVeil = st.add(veil(W, '#dff4ff', 0.18), 0)
  const hotVeil = st.add(veil(W, '#ff7a2a', 0.16), 0)

  // ---- Articuno ----------------------------------------------------------------

  // Ice Beam: a pale beam from the beak; the foe frosts over.
  const iceBeam = (S: Mon, X: Mon) => {
    faceTo(S, X.cx)
    S.once(A(S, 'shoot'))
    const m = mouth(S)
    const land = beamAt(m.x, X.cx - S.face * X.body * 0.3, m.alt, S.at - 0.1, 0.8, '#dff6ff', '#7fd8ff')
    S.hold(pose(S, 'shoot'), 0.9)
    boom(ICE_BURST, X.cx - S.face * X.body * 0.3, m.alt, land)
    flinch(X, land, 10, S.face, '#bfeaff', 0.8)
  }
  // Blizzard: a band of snow sweeps the strip the way it faces; everyone in its path is frosted.
  const blizzard = (S: Mon) => {
    const dir: Face = S.cx < mid ? 1 : -1
    S.turnTo(dir)
    S.once(A(S, 'shoot'))
    const at = S.at - 0.2
    veilPulse(coldVeil, at, 1.2)
    const m = mouth(S)
    const end = dir === 1 ? W + 10 : -10
    const speed = 170
    for (let i = 0; i < 18; i++) {
      const p = st.add(i % 3 ? FLAKE : SNOW, m.x, clamp(m.alt + st.between(-10, 8), 2, 45))
      p.waitUntil(at + i * 0.07)
      const secs = Math.abs(end - m.x) / speed
      p.glide((m.x + end) / 2, clamp(p.alt + st.between(-6, 6), 2, 45), secs / 2, loop(2, 4))
      p.glide(end, clamp(p.alt + st.between(-6, 6), 2, 45), secs / 2, loop(2, 4))
      p.hide()
    }
    S.hold(pose(S, 'shoot'), 1.2)
    // The nearer one flickers frosty; the farther just reels (two flickers at once overfill the strip).
    const near = nearest(S)
    for (const X of birds)
      if (X !== S) flinch(X, at + Math.abs(X.cx - m.x) / speed + 0.1, 8, dir, X === near ? '#e8f8ff' : null, 0.9)
  }
  // Sheer Cold: icy mist round the foe, then a block of ice locks it in, and shatters.
  const sheerCold = (S: Mon, X: Mon) => {
    faceTo(S, X.cx)
    S.once(A(S, 'shoot'))
    const at = S.at
    for (let i = 0; i < 3; i++) {
      const p = st.add(MIST, X.cx - MIST.w / 2 + (i - 1) * 8, chest(X) - MIST.h / 2)
      p.waitUntil(at + i * 0.1)
      p.once(seq([0, 1, 2, 3], 8))
      p.hide()
    }
    wait(X, at + 0.3)
    const blk = iceBlock(X.body * 1.9, X.head * 0.95)
    const b = st.add(blk, X.cx - blk.w / 2, X.alt + 1)
    b.waitUntil(at + 0.3)
    b.once(seq([0, 1], 5))
    b.hold(seq([1], 60), 1.1)
    b.hold(seq([2], 60), 0.4)
    b.hide()
    const ov = st.add(tintOf(X.mon, '#bfeaff', 0.6), X.x, X.alt)
    ov.turnTo(X.face)
    ov.showAt(at + 0.4, frameOf(X, 'hurt'))
    ov.waitUntil(b.at)
    ov.hide()
    X.hold(A(X, 'hurt'), b.at - X.at)
    for (let i = 0; i < 8; i++) {
      const p = st.add(SHARD, X.cx + st.between(-6, 6), chest(X))
      p.waitUntil(b.at)
      const dx = st.between(-24, 24)
      p.glide(X.cx + dx * 0.5, chest(X) + st.between(2, 8), 0.2, loop(2, 4))
      p.glide(X.cx + dx, WL - 2, 0.5, loop(2, 4))
      p.hide()
    }
    // Free, it shivers.
    const x0 = X.x
    for (let i = 0; i < 6; i++) X.glide(x0 + (i % 2 ? 1 : -1), X.alt, 0.07, A(X, 'hurt'))
    X.glide(x0, X.alt, 0.04, A(X, 'hurt'))
    S.hold(pose(S, 'shoot'), Math.max(0, X.at - S.at - 0.8))
  }

  // ---- Zapdos ------------------------------------------------------------------

  const thunderbolt = (S: Mon, X: Mon) => {
    faceTo(S, X.cx)
    S.once(A(S, 'shoot'))
    const at = S.at - 0.1
    const m = mouth(S)
    zapLine(m.x, m.alt, X.cx - S.face * X.body * 0.3, chest(X), at, 0.5)
    boom(ZAP, X.cx, chest(X), at + 0.05)
    S.hold(pose(S, 'shoot'), 0.5)
    flinch(X, at, 10, S.face, '#fff36b', 0.7)
  }
  // Thunder: it gathers a charge, then a bolt cracks down from the sky; a miss hits the sea.
  const thunder = (S: Mon, X: Mon, hit: boolean) => {
    faceTo(S, X.cx)
    const c = crackle(S.w, S.skin.h, seed++)
    const sp = st.add(c, S.x, S.alt)
    sp.waitUntil(S.at)
    sp.hold(loop(3, 3), 0.9)
    sp.hide()
    S.hold(A(S, 'charge'), 0.9)
    S.once(A(S, 'shoot'))
    const at = S.at - 0.1
    if (!hit) {
      wait(X, at - 0.35)
      flyTo(X, clamp(X.cx + (X.cx < mid ? -1 : 1) * 26, W * 0.08 + X.body, W * 0.92 - X.body), 110)
    }
    const tx = hit ? X.cx : X.cx - (X.cx < mid ? -1 : 1) * 26
    const ta = hit ? chest(X) + 4 : WL - 1
    zapLine(tx + st.between(-4, 4), STAGE_H + 2, tx, ta, at, 0.4)
    veilPulse(whiteFlash, at, 0.05)
    if (hit) {
      boom(BIG_ZAP, tx, ta, at + 0.05)
      flinch(X, at, 6, X.face === 1 ? -1 : 1, '#fff36b', 0.9)
    } else {
      boom(SPLASH, tx, WL, at + 0.05)
      spray(tx, at + 0.1, 8)
    }
    S.hold(pose(S, 'shoot'), 0.6)
  }
  // Drill Peck: it spins beak-first into the foe and back.
  const drillPeck = (S: Mon, X: Mon) => {
    const dir: Face = X.cx > S.cx ? 1 : -1
    const from = S.cx
    const to = X.cx - dir * (X.body + S.body * 0.6)
    const n = Math.max(3, Math.round(Math.abs(to - from) / 14))
    for (let i = 1; i <= n; i++) {
      S.turnTo(i % 2 ? dir : ((-dir) as Face))
      S.glide(from + ((to - from) * i) / n - S.w / 2, S.alt, Math.abs(to - from) / n / 220, pose(S, 'shoot'))
    }
    S.turnTo(dir)
    st.spark(X.cx - dir * X.body * 0.6, chest(X), S.at, true)
    flinch(X, S.at, 14, dir)
    S.hold(pose(S, 'shoot'), 0.2)
    flyTo(S, from, 110)
    S.turnTo(dir)
  }

  // ---- Moltres -----------------------------------------------------------------

  const flamethrower = (S: Mon, X: Mon) => {
    faceTo(S, X.cx)
    S.once(A(S, 'shoot'))
    const m = mouth(S)
    const tx = X.cx - S.face * X.body * 0.3
    const deg = (Math.atan2(m.alt - chest(X), Math.abs(tx - m.x)) * 180) / Math.PI
    const at = S.at - 0.05
    const reach = jet(m.x, m.alt, S.face, Math.abs(tx - m.x) + 6, deg, at, 1)
    S.hold(pose(S, 'shoot'), 1.1)
    flinch(X, reach, 12, S.face, '#ff8a2a', 1)
    smoke(X.cx, chest(X), reach + 0.9)
  }
  // Fire Spin: a whirl of fire closes round the foe and burns.
  const fireSpin = (S: Mon, X: Mon) => {
    faceTo(S, X.cx)
    S.once(A(S, 'shoot'))
    const at = S.at
    const R = Math.max(10, X.head * 0.42)
    const rg = flameRing(R, seed++)
    const p = st.add(rg, X.cx - rg.w / 2, chest(X) - rg.h / 2)
    p.waitUntil(at)
    // Two of its four frames: enough to whirl, and lighter.
    p.hold(seq([0, 2], 3), 1.4)
    p.hide()
    wait(X, at)
    flash(X, '#ff8a2a', at, 1.4, 0.1, 0.7)
    X.hold(A(X, 'hurt'), 1.4)
    S.hold(pose(S, 'shoot'), 0.8)
    smoke(X.cx, chest(X), at + 1.2)
  }
  // Heat Wave: scorching ripples roll out across the strip; the air glows.
  const heatWave = (S: Mon) => {
    const dir: Face = S.cx < mid ? 1 : -1
    S.turnTo(dir)
    S.once(A(S, 'shoot'))
    const at = S.at - 0.2
    veilPulse(hotVeil, at, 1)
    const m = mouth(S)
    const speed = 150
    for (let i = 0; i < 3; i++) {
      const p = st.add(HEAT, m.x - HEAT.w / 2, 8)
      p.turnTo(dir)
      p.waitUntil(at + i * 0.25)
      p.glide(dir === 1 ? W + 6 : -HEAT.w - 6, 8, Math.abs(W - m.x) / speed + 0.3, loop(2, 5))
      p.hide()
    }
    S.hold(pose(S, 'shoot'), 1)
    const near = nearest(S)
    for (const X of birds) if (X !== S) flinch(X, at + Math.abs(X.cx - m.x) / speed, 8, dir, X === near ? '#ff8a2a' : null, 0.7)
  }

  // ---- Clashes -------------------------------------------------------------------

  // Ice Beam against Thunderbolt: they meet between the two and burst.
  const clash = (I: Mon, Z: Mon, F?: Mon) => {
    faceTo(I, Z.cx)
    faceTo(Z, I.cx)
    if (F) faceTo(F, Z.cx)
    settle()
    // Straight to the firing pose: their wind-ups too, all at once, overfill the strip.
    for (const m of [I, Z, ...(F ? [F] : [])]) m.hold(pose(m, 'shoot'), 0.3)
    const at = settle() - 0.1
    const mi = mouth(I)
    const mz = mouth(Z)
    const p1 = (mi.x + Z.cx) / 2
    const pa = (mi.alt + chest(Z)) / 2
    beamAt(mi.x, p1, mi.alt, at, 1.4, '#dff6ff', '#7fd8ff')
    zapLine(Z.cx, chest(Z), p1, pa, at, 1.5)
    if (F) {
      // And Moltres's fire meets the other side of Zapdos's storm.
      const mf = mouth(F)
      const p2 = (mf.x + Z.cx) / 2
      const deg = (Math.atan2(mf.alt - pa, Math.abs(p2 - mf.x)) * 180) / Math.PI
      jet(mf.x, mf.alt, F.face, Math.abs(p2 - mf.x) + 2, deg, at, 1.3)
      zapLine(Z.cx, chest(Z) - 2, p2, pa, at, 1.5)
      for (let k = 0; k < 3; k++) st.spark(p2 + st.between(-4, 4), pa + st.between(-5, 5), at + 0.3 + k * 0.4)
      boom(BIG_BOOM, p2, pa, at + 1.5)
    }
    for (let k = 0; k < 3; k++) st.spark(p1 + st.between(-4, 4), pa + st.between(-5, 5), at + 0.3 + k * 0.4)
    boom(STEAM, p1, pa, at + 1.5)
    veilPulse(whiteFlash, at + 1.5, 0.1)
    for (const m of [I, Z, ...(F ? [F] : [])]) m.hold(pose(m, 'shoot'), at + 1.5 - m.at)
    flinch(I, at + 1.6, 14, I.cx < Z.cx ? -1 : 1, F ? null : '#ffffff')
    // Caught between both, Zapdos takes it without a flicker: three at once overfill the strip.
    flinch(Z, at + 1.6, F ? 0 : 14, Z.cx < I.cx ? -1 : 1, F ? null : '#ffffff', F ? 0.9 : 0.5)
    if (F) flinch(F, at + 1.6, 14, F.cx < Z.cx ? -1 : 1, null)
  }

  // ---- The weather ---------------------------------------------------------------

  // How wild the storm is, from 0 to 3: the dark deepens and the rain thickens.
  let storminess = 0
  const worsen = (at: number) => {
    storminess++
    dark.waitUntil(at)
    dark.once(seq([Math.min(3, storminess)], 60))
  }

  // ---- The show --------------------------------------------------------------------

  stormSky.once(seq([0, 1, 2, 3], 12))
  iceIsle.showAt(0.4, 0)
  haze.waitUntil(0.4)
  back.once(fadeIn(0, SEA_N))
  front.once(fadeIn(0, FRONT_N))
  dark.showAt(0.6, 0)

  // The birds arrive: Articuno and Moltres from their sides, Zapdos with a thunderclap.
  const pace = clamp(W / 7, 70, 150)
  flyTo(AR, home.get(AR)!, pace)
  flyTo(MO, home.get(MO)!, pace)
  ZA.teleport(home.get(ZA)! - ZA.w / 2, STAGE_H + 4)
  ZA.waitUntil(1.6)
  zapLine(mid + 3, STAGE_H + 2, mid, WL, 1.4, 0.35)
  veilPulse(whiteFlash, 1.4, 0.05)
  ZA.glide(ZA.x, ALT.zapdos, 0.9, walk(ZA))
  settle()
  // Each cries out with its element round it.
  for (const m of birds) {
    faceTo(m, mid)
    if (m === ZA) m.turnTo(s)
    m.once(A(m, 'shoot'))
    m.hold(pose(m, 'shoot'), 0.4)
  }
  const t0 = settle()
  for (let i = 0; i < 8; i++) {
    const f = st.add(FLAKE, AR.cx + st.between(-24, 24), st.between(20, 44))
    f.waitUntil(t0 - 1 + i * 0.1)
    f.glide(f.x + st.between(-4, 4), f.alt - 12, 0.9, loop(2, 5))
    f.hide()
    const e = st.add(EMBER, MO.cx + st.between(-20, 20), st.between(6, 30))
    e.waitUntil(t0 - 1 + i * 0.1)
    e.glide(e.x + st.between(-4, 4), e.alt + 14, 0.9, loop(3, 6))
    e.hide()
  }
  const sc = st.add(crackle(ZA.w, ZA.skin.h, seed++), ZA.x, ZA.alt)
  sc.waitUntil(t0 - 1)
  sc.hold(loop(3, 3), 1)
  sc.hide()
  hover(AR, 0.5)
  settle()

  // The fight: each turn one bird attacks; Zapdos, between the others, can
  // reach either, while the outer two reach past it only with Blizzard, Heat
  // Wave or a bolt from the sky.
  const turns = W < 500 ? 9 : 10
  let last: Mon | null = null
  for (let i = 0; i < turns; i++) {
    regroup()
    if (i === 3) {
      clash(AR, ZA)
      worsen(settle())
      continue
    }
    const pool = birds.filter(m => m !== last)
    const S = pool[Math.floor(rand() * pool.length)]!
    last = S
    const r = rand()
    if (S === AR) r < 0.4 ? iceBeam(AR, ZA) : r < 0.7 ? blizzard(AR) : sheerCold(AR, ZA)
    else if (S === MO) r < 0.4 ? flamethrower(MO, ZA) : r < 0.7 ? heatWave(MO) : fireSpin(MO, ZA)
    else {
      const X = rand() < 0.5 ? AR : MO
      r < 0.4 ? thunderbolt(ZA, X) : r < 0.75 ? thunder(ZA, X, rand() < 0.7) : drillPeck(ZA, X)
    }
    settle()
    if (i === 1 || i === 5) worsen(settle())
  }

  // All at once: Ice Beam and Flamethrower into Zapdos's storm from both sides.
  regroup()
  clash(AR, ZA, MO)
  worsen(settle())
  for (let i = 0; i < 4; i++) {
    const b = st.add(farBolt(seed++), st.between(W * 0.1, W * 0.9), HORIZON - 1)
    b.waitUntil(settle() + 0.2 + i * 0.35)
    b.hold(loop(2, 3), 0.2)
    b.hide()
  }

  // The sea glows and swells; the birds draw back, wary.
  home.set(AR, mid + s * u * 0.42)
  home.set(ZA, mid - s * u * 0.18)
  home.set(MO, mid - s * u * 0.4)
  regroup(55)
  const tg = settle()
  glow.teleport(lugiaX - GLOW.w / 2, WL - 8)
  glow.waitUntil(tg)
  glow.hold(seq([0, 1, 2, 1], 8), 1.8)
  for (let i = 0; i < 4; i++) {
    const p = st.add(DROP, lugiaX + st.between(-14, 14), WL - 2)
    p.waitUntil(tg + 0.3 + i * 0.3)
    p.glide(p.x, WL + 3, 0.3, still)
    p.hide()
  }
  for (const m of birds) {
    faceTo(m, lugiaX)
    hover(m, 1.8)
  }

  // Lugia rises from the sea in a burst of spray.
  const rise = tg + 1.8
  glow.waitUntil(rise)
  glow.hide()
  LU.teleport(lugiaX - LU.w / 2, -LU.skin.h)
  LU.turnTo((-s) as Face)
  LU.waitUntil(rise)
  LU.glide(LU.x, 4, 1.1, walk(LU))
  boom(SPLASH, lugiaX, WL, rise + 0.1)
  boom(SPLASH, lugiaX + st.between(-14, 14), WL + 4, rise + 0.4)
  spray(lugiaX, rise + 0.1, 10, 28, 20)
  spray(lugiaX, rise + 0.6, 8, 22, 14)
  hover(LU, 0.6)
  // The birds, startled, hop back a little; then turn on Lugia and power up.
  for (const m of birds) {
    wait(m, rise + 0.3)
    m.glide(m.x + (m.cx < lugiaX ? -6 : 6), m.alt, 0.3, walk(m))
  }
  settle(...birds, LU)
  for (const m of birds) faceTo(m, lugiaX)
  const tc = LU.at
  // Each gathers its element: snow, sparks, embers (motes, not glows: the
  // sprites are heavy, and the strip holds only so much at once).
  for (const m of birds) m.hold(pose(m, 'shoot', 0), 1.1)
  for (let i = 0; i < 6; i++) {
    const f = st.add(FLAKE, AR.cx + st.between(-18, 18), st.between(8, 40))
    f.waitUntil(tc + i * 0.15)
    f.glide(AR.cx - 1, chest(AR), 0.4, loop(2, 4))
    f.hide()
    const e = st.add(EMBER, MO.cx + st.between(-18, 18), st.between(8, 40))
    e.waitUntil(tc + i * 0.15)
    e.glide(MO.cx - 1, chest(MO), 0.4, loop(3, 4))
    e.hide()
  }
  const ca = st.add(crackle(ZA.w, ZA.skin.h, seed++), ZA.x, ZA.alt)
  ca.waitUntil(tc)
  ca.hold(loop(3, 3), 1.1)
  ca.hide()

  // Aeroblast: a whirling column of air into the sky; the shockwave throws them apart.
  LU.once(A(LU, 'shoot'))
  const fire = LU.at - 0.1
  const lm = mouth(LU)
  const ab = st.add(AEROBLAST, LU.face === 1 ? lm.x - AB_X : lm.x - (AEROBLAST.w - AB_X), lm.alt - AB_Y)
  ab.turnTo(LU.face)
  ab.waitUntil(fire)
  ab.once(seq([0, 1, 2], 3))
  ab.hold(seq([3, 4], 3), 0.9)
  ab.once(seq([2, 1, 0], 3))
  ab.hide()
  LU.hold(pose(LU, 'shoot'), 1.2)
  veilPulse(whiteFlash, fire + 0.1, 0.15)
  for (let k = 0; k < 2; k++) {
    const w = st.add(SHOCK, lm.x - SHOCK.w / 2, lm.alt - SHOCK.h / 2)
    w.waitUntil(fire + 0.15 + k * 0.3)
    w.once(SPREAD)
    w.hide()
  }
  for (const m of birds) {
    const dir: Face = m.cx < LU.cx ? -1 : 1
    // No flicker: the strip is already full of Lugia and the flash.
    flinch(m, fire + 0.3 + Math.abs(m.cx - LU.cx) / 300, 10, dir, null, 0.6)
    faceTo(m, LU.cx)
  }
  const held = settle(...birds, LU)

  // Held still in a psychic glow, then Lugia sings: the storm clears to gold.
  const holdFor = 1.6
  for (const m of birds) {
    const ov = st.add(tintOf(m.mon, '#8fd8ff', 0.45), m.x, m.alt)
    ov.turnTo(m.face)
    const f = A(m, 'walk').seq[0]!
    ov.showAt(held, f)
    ov.waitUntil(held + holdFor)
    ov.hide()
    m.hold({ seq: [f], ticks: [60] }, holdFor)
  }
  hover(LU, holdFor)
  const sing = LU.at
  const songSecs = 6.5
  LU.hold(pose(LU, 'shoot', 1), songSecs)
  for (let k = 0; k < 7; k++) {
    const r = st.add(SONG, LU.cx - SONG.w / 2, chest(LU) - SONG.h / 2)
    r.waitUntil(sing + k * 0.85)
    r.once(SPREAD)
    r.hide()
  }
  const lmouth = { x: LU.cx + LU.face * LU.body * 0.6, alt: LU.alt + LU.head * 0.75 }
  for (let k = 0; k < 14; k++) {
    const n = st.add(NOTES[k % NOTES.length]!, lmouth.x - 2, lmouth.alt - 3)
    n.waitUntil(sing + 0.2 + k * 0.42)
    const dir = k % 2 ? 1 : -1
    const tx = LU.cx + dir * st.between(40, Math.min(160, W * 0.4))
    n.glide((lmouth.x + tx) / 2, clamp(lmouth.alt + st.between(2, 8), 4, 40), 0.7, still)
    n.glide(tx, clamp(lmouth.alt + st.between(-14, 4), 4, 40), 0.7, still)
    n.hide()
  }
  for (const m of birds) hover(m, songSecs)
  // The storm clears: the dark lifts, the rain stops, the sea turns gold.
  const calm = sing + 2
  dark.waitUntil(calm)
  dark.once(seq([Math.max(0, Math.min(3, storminess) - 1), 0], 20))
  dark.hide()
  goldSky.waitUntil(calm)
  goldSky.once(seq([0, 1, 2, 3], 14))
  stormSky.hold(seq([3], 60), Math.max(0, calm + 0.6 - stormSky.at))
  stormSky.once(seq([2, 1, 0], 14))
  stormSky.hide()

  // Each bird bows its head to Lugia and flies home: Articuno and Moltres to
  // their sides, Zapdos up into the clearing sky.
  const go = sing + songSecs
  for (const m of birds) {
    wait(m, go)
    m.glide(m.x, m.alt - 3, 0.35, walk(m))
    m.glide(m.x, m.alt + 3, 0.35, walk(m))
    hover(m, 0.3)
  }
  flyTo(AR, s === 1 ? W + AR.w : -AR.w, 70, ALT.articuno + 3)
  AR.hide()
  wait(MO, go + 1.2)
  flyTo(MO, s === 1 ? -MO.w : W + MO.w, 70, ALT.moltres + 3)
  MO.hide()
  wait(ZA, go + 0.6)
  ZA.turnTo((-s) as Face)
  ZA.glide(ZA.x - s * 30, STAGE_H + 6, 1.6, walk(ZA))
  ZA.hide()
  hover(LU, 1.5)
  faceTo(LU, s === 1 ? W : 0)

  // Lugia's cry, and back into the sea.
  const out = Math.max(AR.at, MO.at, ZA.at) - 0.5
  wait(LU, out)
  LU.once(A(LU, 'shoot'))
  const cry = st.add(SONG, LU.cx - SONG.w / 2, chest(LU) - SONG.h / 2)
  cry.waitUntil(LU.at - 0.2)
  cry.once(SPREAD)
  cry.hide()
  LU.hold(pose(LU, 'shoot'), 0.5)
  hover(LU, 0.4)
  LU.glide(LU.x, -LU.skin.h - 2, 1, walk(LU))
  LU.hide()
  const dive = LU.at - 0.6
  boom(SPLASH, LU.cx, WL, dive)
  spray(LU.cx, dive, 10, 26, 18)
  spray(LU.cx, dive + 0.4, 6, 18, 10)

  // ---- The weather all through -------------------------------------------------

  const end = LU.at + 3
  // Rain while it storms.
  rainA.waitUntil(4)
  rainA.hold(loop(3, 4), Math.max(0, calm + 0.5 - rainA.at))
  rainA.hide()
  // Snow over the ice island's side, embers over the fire's, until the calm.
  for (let t = 1; t < calm; t += st.between(0.25, 0.5)) {
    const f = st.add(SNOW, mid + s * u * st.between(0.25, 0.6), STAGE_H - 2)
    f.waitUntil(t)
    f.glide(f.x - s * st.between(4, 12), WL, st.between(2, 3), still)
    f.hide()
    const e = st.add(EMBER, mid - s * u * st.between(0.25, 0.6), HORIZON)
    e.waitUntil(t + 0.1)
    e.glide(e.x + st.between(-6, 6), STAGE_H - 2, st.between(1.6, 2.6), loop(3, 8))
    e.hide()
  }
  // Lightning over the storm island now and then.
  for (let t = 3; t < calm - 1; t += st.between(2.5, 5)) {
    const b = st.add(farBolt(seed++), stormIsle.x + st.between(2, STORM_ISLE.w - 14), HORIZON - 1)
    b.waitUntil(t)
    b.hold(loop(2, 3), 0.25)
    b.hide()
  }
  stormIsle.waitUntil(0.4)
  stormIsle.hold(seq([0, 0, 0, 1], 20), Math.max(0, calm - stormIsle.at))
  stormIsle.hold(seq([2], 60), 0.1)
  // The islands, the haze and the sea stay; the sea calms with the sky.
  fireIsle.waitUntil(0.4)
  fireIsle.hold(loop(2, 20), Math.max(0, end - 0.4 - fireIsle.at))
  fireIsle.hide()
  haze.hold(loop(3, 10), Math.max(0, calm - haze.at))
  haze.hide()
  for (const a of [iceIsle, stormIsle]) {
    a.waitUntil(end - 0.4)
    a.hide()
  }
  back.hold(loop(2, 40), Math.max(0, calm - back.at))
  back.hold(loop(2, 40, 2), Math.max(0, end - 0.5 - back.at))
  back.once(fadeOut(2, SEA_N))
  back.hide()
  front.hold(loop(3, 7, 0), Math.max(0, calm - front.at))
  front.hold(loop(3, 12, 3), Math.max(0, end - 0.5 - front.at))
  front.once(fadeOut(3, FRONT_N))
  front.hide()
  goldSky.hold(seq([3], 60), Math.max(0, end - 0.6 - goldSky.at))
  goldSky.once(seq([2, 1, 0], 10))
  goldSky.hide()
  return st.done()
}
