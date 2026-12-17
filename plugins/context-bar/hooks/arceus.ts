// Scene 14: Arceus calms a fight among ice Pokémon. A crystal ice cavern over
// a frozen lake: an aurora glowing pale through the roof, icicles, crystal
// spires catching the light, snow drifting and frost mist low on the ice.
//   1. Glaceon, Alolan Ninetales, Froslass, Mamoswine and Abomasnow fight a
//      free-for-all. Glaceon throws Ice Shard, breathes Freeze-Dry or turns a
//      shot back with Mirror Coat; Ninetales whips up a Blizzard, fires a
//      Moonblast, flares Dazzling Gleam or raises an Aurora Veil that a charge
//      bounces off; Froslass fires Ice Beam, Shadow Ball and Ominous Wind;
//      Mamoswine brings down Icicle Crash, Earthquake (Froslass floats over
//      it) and Ice Fang; Abomasnow swings Wood Hammer (and takes the recoil),
//      throws an Ice Punch and drops an Avalanche. Crystals caught in the
//      blasts shatter; the fight grows until two clash at once.
//   2. The cold deepens and a pillar of light breaks through the roof. Arceus,
//      holding the Icicle Plate, descends in it, and its call freezes everyone
//      where they stand. Judgment: it rears, gathers the cold into an orb of
//      light and throws it skyward; the cave flashes white and countless
//      shards of icy light rain down all along the ice, ringing each fighter,
//      and each is sealed in a block of ice, a warning.
//   3. The ice cracks away and new crystals have grown where the old ones
//      shattered. Calmed, they bow to Arceus and go their separate ways; Arceus
//      rises back up the column of light, and the cave sparkles quiet again.
import { SP, STAGE_H, TICK, pix, rng, skin, type Anim, type Episode, type Face, type Skin } from './actor'
import { BOOM, CRACK, PUFF_OUT, beam, energyOrb, explosion, loop, puff, scaled, seq, sky, still, tinted, twinkle, veil } from './fx'
import { A, Stage, clamp, debris, goC, type Mon } from './kit'

// How much larger (or smaller) than its sprite each one is drawn.
const K: Record<string, number> = { glaceon: 1.15, mamoswine: 1.15, froslass: 1.1, alolaNinetales: 1.15, abomasnow: 1.1, arceus: 0.9 }
// The floaters hover this high over the ice.
const FLOAT: Record<string, number> = { froslass: 4 }
const CAST = ['glaceon', 'alolaNinetales', 'froslass', 'mamoswine', 'abomasnow']

// Heat maps in ice: white core to deep blue, frost for smoke.
const ICE: Record<string, string> = {
  '0': '#ffffff', '1': '#eefcff', '2': '#c8f2ff', '3': '#9fe4ff', '4': '#6cc8f0', '5': '#3f9ad8', '6': '#2a6ab0', s: '#e8f8ff', S: '#bfe8ff',
}

// Skins built once per load.
const cache = new Map<string, Skin>()
const once = (key: string, make: () => Skin) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!)
const tintOf = (mon: string, color: string, op = 0.85) => once(`${mon}${color}${op}`, () => tinted(scaled(skin(mon), K[mon]!), color, op))

// ---- Effects ------------------------------------------------------------------

const BURST_S = explosion(5, 3, ICE)
const BURST_M = explosion(9, 5, ICE)
const BURST_L = explosion(14, 9, ICE)
const DARK_BURST = explosion(7, 23)
const FROST_PUFF = puff(5, '#d8f4ff', 13)
const MIST = puff(9, '#cfe8ff', 17)
const SNOW_PUFF = puff(4, '#eef8ff', 19)
const SHARD: Skin = { w: 3, h: 3, art: [pix(['.w.', 'wcw', '.c.'], { w: '#ffffff', c: '#8fdcff' })] }
const ICE_PAL = { c: '#6cc8f0', w: '#d8f6ff', W: '#ffffff' }
// An ice shard in flight, pointing right: a sharp diamond.
const ICE_SHARD: Skin = { w: 7, h: 3, art: [pix(['..cww..', 'ccwwwwW', '..cww..'], ICE_PAL), pix(['.cww...', 'cwwwwW.', '.cww...'], ICE_PAL)] }
// An icicle falling point first.
const ICICLE: Skin = {
  w: 5,
  h: 12,
  art: [pix(['ccccc', 'cwwwc', 'cwwwc', '.cwc.', '.cwc.', '.cwc.', '.cwc.', '..c..', '..c..', '..w..', '..w..', '..W..'], ICE_PAL)],
}
// An ice block of Avalanche.
const BLOCK: Skin = {
  w: 9,
  h: 7,
  art: [pix(['ddddddddd', 'dwwllllld', 'dwlllllld', 'dllllllld', 'dlllllwld', 'dllllwwld', 'ddddddddd'], { d: '#4f9ad0', l: '#bfeaff', w: '#ffffff' })],
}
const SHADOW_BALL = energyOrb(4, '#6a3fa0', '#2a1040', '#c08aff', 31, '#d9b8ff')
const FROST_ORB = energyOrb(3, '#9fe4ff', '#3f9ad8', '#ffffff', 37)
const SPARKLE = twinkle('#dff6ff')
const SILVER = twinkle('#ffffff')
// Ominous Wind: a dark crescent of wind, two flickers, travelling right.
const GUST: Skin = {
  w: 10,
  h: 16,
  art: [0, 1].map(k => `<path d="M2 1Q${9 - k} 8 2 15" stroke="#3a1a5a" stroke-width="3" stroke-opacity=".7" fill="none"/><path d="M3 2Q${9 - k} 8 3 14" stroke="#b07aff" fill="none"/>`),
}
// Blizzard: a squall of streaks and flakes blowing right, three frames.
const BLIZZARD: Skin = (() => {
  const w = 44
  const h = 34
  const rand = rng(7)
  const art = [0, 1, 2].map(f => {
    let d = ''
    let flakes = ''
    for (let i = 0; i < 16; i++) {
      const x = ((rand() * w + f * 9) % (w - 8)) + 1
      const y = rand() * (h - 3) + 1
      d += `M${x.toFixed(0)} ${y.toFixed(0)}.5h${(4 + rand() * 6).toFixed(0)}`
      if (i % 2) flakes += `M${((x + 6) % w).toFixed(0)} ${((y + 3) % h).toFixed(0)}.5h1`
    }
    return `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="#e8f6ff" fill-opacity=".22"/><path d="${d}" stroke="#ffffff" stroke-opacity=".8"/><path d="${flakes}" stroke="#ffffff" stroke-width="2"/>`
  })
  return { w, h, art }
})()
// Mirror Coat: a shimmering sheen, pink to gold to cyan, round a body w × h.
const mirror = (w: number, h: number): Skin => ({
  w,
  h,
  art: ['#ffb0f0', '#fff0a0', '#b0f0ff'].map(
    c => `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2 - 1}" ry="${h / 2 - 1}" fill="${c}" fill-opacity=".25" stroke="${c}" stroke-width="1.5"/><path d="M${(w * 0.3).toFixed(0)} ${(h * 0.25).toFixed(0)}l3 -2M${(w * 0.65).toFixed(0)} ${(h * 0.7).toFixed(0)}l3 -2" stroke="#ffffff"/>`,
  ),
})
// A block of ice round a body w × h: frames 0 forming, 1 whole, 2 cracked, 3 breaking apart.
const iceBlock = (w: number, h: number): Skin => {
  const body = (hh: number) =>
    `<rect x="1" y="${h - hh + 1}" width="${w - 2}" height="${hh - 2}" fill="#bfefff" fill-opacity=".5" stroke="#ffffff" stroke-opacity=".85"/>` +
    `<path d="M4 ${h - hh + 4}l5 -2M${w - 9} ${h - 5}l5 -2" stroke="#ffffff"/>`
  const cracks = `<path d="M${(w * 0.5).toFixed(0)} ${(h * 0.15).toFixed(0)}l-3 ${(h * 0.25).toFixed(0)}l5 ${(h * 0.2).toFixed(0)}l-4 ${(h * 0.3).toFixed(0)}M${(w * 0.2).toFixed(0)} ${(h * 0.5).toFixed(0)}l${(w * 0.3).toFixed(0)} -2" stroke="#2a6ab0" fill="none"/>`
  const pieces = [0, 1, 2, 3]
    .map(i => `<rect x="${((i % 2) * (w / 2) + (i % 2 ? 3 : -3)).toFixed(0)}" y="${(Math.floor(i / 2) * (h / 2) + (i < 2 ? -3 : 2)).toFixed(0)}" width="${(w / 2 - 2).toFixed(0)}" height="${(h / 2 - 2).toFixed(0)}" fill="#bfefff" fill-opacity=".35" stroke="#ffffff" stroke-opacity=".6"/>`)
    .join('')
  return { w, h, art: [body(Math.round(h * 0.45)), body(h), body(h) + cracks, pieces] }
}
// Moonblast: a pale pink moon. Dazzling Gleam: a ring of light flaring outward.
const MOON = energyOrb(4, '#ffc4ec', '#d86aa8', '#ffffff', 43, '#fff4fb')
const PINK: Record<string, string> = {
  '0': '#ffffff', '1': '#fff0fa', '2': '#ffd6f0', '3': '#ffb0e0', '4': '#f080c0', '5': '#c8509a', '6': '#8a2a6a', s: '#fff0fa', S: '#ffd6f0',
}
const PINK_BURST = explosion(8, 47, PINK)
const GLEAM: Skin = (() => {
  const c = 17.5
  const art = [5, 9, 13, 17].map((r, i) => {
    let rays = ''
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + i * 0.2
      rays += `M${(c + Math.cos(a) * (r - 4)).toFixed(1)} ${(c + Math.sin(a) * (r - 4)).toFixed(1)}L${(c + Math.cos(a) * r).toFixed(1)} ${(c + Math.sin(a) * r).toFixed(1)}`
    }
    return `<circle cx="${c}" cy="${c}" r="${r}" stroke="#ffe0f6" stroke-width="2" stroke-opacity="${(0.9 - i * 0.18).toFixed(2)}"/><path d="${rays}" stroke="#ffffff" stroke-opacity="${(0.9 - i * 0.15).toFixed(2)}"/>`
  })
  return { w: 35, h: 35, art }
})()
// Aurora Veil: a curtain of shifting colour, w × h, three frames.
const veilOf = (w: number, h: number): Skin => ({
  w,
  h,
  art: [0, 1, 2].map(f =>
    ['#7fffc8', '#7fd4ff', '#c39bff', '#ffb0e0']
      .map((c, i) => {
        const x = ((i * 3 + f * 2) % (w - 2)) + 1
        return `<path d="M${x} 1Q${x + 3} ${(h / 2).toFixed(0)} ${x} ${h - 1}" stroke="${c}" stroke-width="2" stroke-opacity=".55" fill="none"/>`
      })
      .join('') + `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="3" fill="#dff6ff" fill-opacity=".12" stroke="#ffffff" stroke-opacity=".35"/>`,
  ),
})
// Wood Hammer: a burst of splinters and leaves.
const WOOD: Record<string, string> = {
  '0': '#fff6d0', '1': '#e8f0a0', '2': '#a8d860', '3': '#6cb040', '4': '#8a6a3a', '5': '#6a4a2a', '6': '#3a2a1a', s: '#d8e8b0', S: '#a8c080',
}
const WOOD_BURST = explosion(10, 53, WOOD)
// The column of light Arceus comes and goes by: frames 0-3 widening, 3-4 shimmering.
const PILLAR: Skin = (() => {
  const w = 40
  const col = (cw: number, op: number) => `<rect x="${((w - cw) / 2).toFixed(1)}" width="${cw}" height="${STAGE_H}" fill="#eafcff" fill-opacity="${op}"/>`
  const art = [6, 16, 28, 38].map((cw, i) => col(cw, 0.12 + i * 0.03) + col(Math.max(2, cw * 0.45), 0.25 + i * 0.05) + col(2, 0.6))
  art.push(col(36, 0.2) + col(18, 0.38) + col(4, 0.55) + `<path d="M8 6v4M31 20v4M12 34v3M27 40v3" stroke="#ffffff"/>`)
  return { w, h: STAGE_H, art }
})()
// Judgment: the orb of cold light Arceus gathers, and the shards it rains down.
const JUDG_ORB = energyOrb(5, '#bff2ff', '#3f9ad8', '#ffffff', 41, '#ffffff')
const JUDG_ORB_BIG = scaled(JUDG_ORB, 1.8)
const MOTE: Skin = { w: 2, h: 2, art: ['<rect width="2" height="2" fill="#dff8ff"/>', '<rect width="2" height="2" fill="#ffffff" fill-opacity=".7"/>'] }
// A volley of Judgment: shafts of icy light striking down from the roof at
// each of `xs`, shaft i starting `delays[i]` frames late. All the shafts of a
// frame share a few paths, so a volley costs little however wide the strip.
// Per shaft: 4 frames reaching down, then the full shaft with a star where it
// strikes, fading over 3 frames.
const volley = (w: number, xs: number[], delays: number[]): Skin => {
  const H = STAGE_H
  const n = Math.max(...delays) + 7
  const art: string[] = []
  for (let k = 0; k < n; k++) {
    let glow = ''
    let core = ''
    let heads = ''
    let stars = ''
    let fade = ''
    xs.forEach((x0, i) => {
      const x = Math.round(x0) + 0.5
      const local = k - delays[i]!
      if (local < 0 || local > 6) return
      if (local < 4) {
        const len = Math.round((H * (local + 1)) / 4)
        glow += `M${x} 0V${len}`
        core += `M${x} 0V${len}`
        heads += `M${x - 2.5} ${len - 5}L${x} ${len}L${x + 2.5} ${len - 5}Z`
      } else if (local === 4) {
        glow += `M${x} 0V${H}`
        core += `M${x} 0V${H}`
        stars += `M${x - 6} ${H - 1.5}h12M${x} ${H - 8}v7M${x - 4} ${H - 6}l8 4M${x + 4} ${H - 6}l-8 4`
      } else if (local === 5) {
        fade += `M${x} 0V${H}`
        stars += `M${x - 4} ${H - 1.5}h8M${x} ${H - 5}v4`
      } else fade += `M${x} ${H * 0.4}V${H}`
    })
    art.push(
      (glow ? `<path d="${glow}" stroke="#9fe4ff" stroke-width="5" stroke-opacity=".35"/><path d="${core}" stroke="#ffffff" stroke-width="2"/>` : '') +
        (heads ? `<path d="${heads}" fill="#ffffff"/>` : '') +
        (fade ? `<path d="${fade}" stroke="#dff8ff" stroke-width="2" stroke-opacity=".45"/>` : '') +
        (stars ? `<path d="${stars}" stroke="#ffffff"/>` : ''),
    )
  }
  return { w, h: H, art }
}
// Ice spikes burst up wherever a volley struck: frames 0-2 growing, all in one path.
const spikeField = (w: number, xs: number[]): Skin => ({
  w,
  h: STAGE_H,
  art: [0.35, 0.7, 1].map(g => {
    let d = ''
    for (const x0 of xs) {
      const x = Math.round(x0)
      const h1 = 9 * g
      const h2 = 6 * g
      d += `M${x - 6} ${STAGE_H}L${x - 3} ${(STAGE_H - h2).toFixed(1)}L${x - 1} ${STAGE_H}L${x} ${(STAGE_H - h1).toFixed(1)}L${x + 2} ${STAGE_H}L${x + 4} ${(STAGE_H - h2 * 0.8).toFixed(1)}L${x + 6} ${STAGE_H}Z`
    }
    return `<path d="${d}" fill="#bfefff" fill-opacity=".85" stroke="#ffffff" stroke-opacity=".8"/>`
  }),
})
// The wheel of light that turns about Arceus as it gathers power: an ellipse
// with four gems, a quarter turn over frames 0-3.
const WHEEL: Skin = (() => {
  const w = 64
  const h = 34
  const art = [0, 1, 2, 3].map(f => {
    let gems = ''
    for (let k = 0; k < 4; k++) {
      const a = ((k + f / 4) * Math.PI) / 2
      const x = w / 2 + Math.cos(a) * (w / 2 - 3)
      const y = h / 2 + Math.sin(a) * (h / 2 - 3)
      gems += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.sin(a) > 0 ? 2.2 : 1.4}" fill="#eafcff"/>`
    }
    return `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2 - 3}" ry="${h / 2 - 3}" stroke="#9fe4ff" stroke-width="2" stroke-opacity=".6"/><ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2 - 3}" ry="${h / 2 - 3}" stroke="#ffffff" stroke-opacity=".5"/>${gems}`
  })
  return { w, h, art }
})()
// The roof lit up from above as Judgment comes: a band of light, frames 0-3 brightening.
const skyGlow = (w: number): Skin => ({
  w,
  h: STAGE_H,
  art: [0.25, 0.5, 0.75, 1].map(
    g => `<rect width="${w}" height="16" fill="#dff8ff" fill-opacity="${(0.12 * g).toFixed(3)}"/><rect width="${w}" height="8" fill="#ffffff" fill-opacity="${(0.18 * g).toFixed(3)}"/><rect width="${w}" height="3" fill="#ffffff" fill-opacity="${(0.4 * g).toFixed(3)}"/>`,
  ),
})
// The orb's streak as it is hurled skyward.
const STREAK: Skin = {
  w: 9,
  h: STAGE_H,
  art: [0.9, 0.5, 0.2].map(op => `<path d="M4.5 0V${STAGE_H}" stroke="#bfefff" stroke-width="7" stroke-opacity="${(op * 0.4).toFixed(2)}"/><path d="M4.5 0V${STAGE_H}" stroke="#ffffff" stroke-width="2" stroke-opacity="${op}"/>`),
}
const JUDG_ORB_MID = scaled(JUDG_ORB, 1.35)
// Arceus's call: rings of cold light spreading out.
const CALL: Skin = (() => {
  const c = 23.5
  const art = [4, 8, 12, 16, 20].map((r, i) => `<circle cx="${c}" cy="${c}" r="${r}" stroke="#eafcff" stroke-width="2" stroke-opacity="${(0.9 - i * 0.16).toFixed(2)}"/>`)
  return { w: 47, h: 47, art }
})()

// ---- The cavern ----------------------------------------------------------------

// The roof: icicles hanging along the top edge, some long.
const icicles = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  let d = ''
  let glints = ''
  for (let x = 2; x < w - 4; x += 5 + rand() * 9) {
    const len = 2 + rand() * (rand() < 0.2 ? 9 : 4)
    d += `M${x.toFixed(0)} 0L${(x + 1.5).toFixed(1)} ${len.toFixed(1)}L${(x + 3).toFixed(0)} 0Z`
    if (rand() < 0.3) glints += `M${(x + 1).toFixed(0)} 0.5h1`
  }
  return { w, h: STAGE_H, art: [`<path d="${d}" fill="#bfe6ff" fill-opacity=".55"/><path d="${glints}" stroke="#ffffff"/>`] }
}
// Crystal spires along the back of the cave: pale and faceted, in two depths.
const spires = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  let far = ''
  let near = ''
  for (let x = rand() * 20; x < w; x += 18 + rand() * 40) {
    const h = 12 + rand() * 20
    const bw = 4 + rand() * 6
    const lean = (rand() - 0.5) * 6
    const pts = `${(x - bw).toFixed(0)},${STAGE_H} ${(x - bw * 0.6 + lean).toFixed(0)},${(STAGE_H - h * 0.8).toFixed(0)} ${(x + lean).toFixed(0)},${(STAGE_H - h).toFixed(0)} ${(x + bw * 0.6 + lean).toFixed(0)},${(STAGE_H - h * 0.8).toFixed(0)} ${(x + bw).toFixed(0)},${STAGE_H}`
    if (rand() < 0.5) far += `<polygon points="${pts}" fill="#6fa8d8" fill-opacity=".22"/>`
    else
      near += `<polygon points="${pts}" fill="#9fd4f5" fill-opacity=".3" stroke="#e0f6ff" stroke-opacity=".35"/><path d="M${(x + lean).toFixed(0)} ${(STAGE_H - h).toFixed(0)}L${x.toFixed(0)} ${STAGE_H}" stroke="#ffffff" stroke-opacity=".25"/>`
  }
  return { w, h: STAGE_H, art: [far + near] }
}
// The aurora through the roof: soft bands of green, cyan and violet, rippling.
const aurora = (w: number): Skin => {
  const band = (y: number, amp: number, ph: number, color: string, op: number) => {
    let d = `M0 ${y}`
    for (let x = 0; x <= w; x += 40) d += `Q${x + 20} ${(y + Math.sin(x / 70 + ph) * amp).toFixed(1)} ${x + 40} ${y}`
    return `<path d="${d}" stroke="${color}" stroke-width="5" stroke-opacity="${op}" fill="none"/>`
  }
  return {
    w,
    h: STAGE_H,
    art: [0, 1, 2].map(f => band(7, 4, f * 0.8, '#7fffc8', 0.16) + band(11, 3, f * 0.8 + 2, '#7fd4ff', 0.14) + band(5, 3, f * 0.8 + 4, '#c39bff', 0.1)),
  }
}
// The frozen lake: a pale band of ice along the bottom with streaks of shine.
const lake = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  let d = ''
  for (let x = rand() * 10; x < w; x += 14 + rand() * 30) d += `M${x.toFixed(0)} ${rand() < 0.5 ? 2 : 3}.5h${(4 + rand() * 10).toFixed(0)}`
  return { w, h: 5, art: [`<rect y="1" width="${w}" height="4" fill="#cfeeff" fill-opacity=".25"/><path d="M0 1.5H${w}" stroke="#e8f8ff" stroke-opacity=".5"/><path d="${d}" stroke="#ffffff" stroke-opacity=".5"/>`] }
}
// A cluster of crystals standing on the ice.
const cluster = (seed: number): Skin => {
  const rand = rng(seed)
  const parts = [0, 1, 2].map(i => {
    const x = 3 + i * 3 + rand() * 2
    const h = 5 + rand() * 6
    return `<polygon points="${(x - 2).toFixed(0)},12 ${(x - 1).toFixed(0)},${(12 - h).toFixed(0)} ${x.toFixed(0)},${(11 - h).toFixed(0)} ${(x + 1).toFixed(0)},${(12 - h).toFixed(0)} ${(x + 2).toFixed(0)},12" fill="#bfefff" fill-opacity=".75" stroke="#ffffff" stroke-opacity=".8"/>`
  })
  return { w: 14, h: 12, art: [parts.join('')] }
}
// Frost creeping over everything: rime up from the ice and down from the roof,
// frame 0 thin, 1 thick. Sparse and whole-pixel, so it stays light on a wide strip.
const frost = (w: number, seed: number): Skin => {
  const rand = rng(seed)
  const art = [0.5, 1].map(g => {
    let d = ''
    for (let x = 0; x < w; x += 6 + Math.floor(rand() * 6)) {
      const up = Math.max(1, Math.round((2 + rand() * 5) * g))
      const down = Math.max(1, Math.round((1 + rand() * 4) * g))
      d += `M${x} ${STAGE_H}v-${up}M${x} 0v${down}`
    }
    return `<path d="${d}" stroke="#e8f8ff" stroke-opacity="${(0.4 + g * 0.4).toFixed(2)}"/>`
  })
  return { w, h: STAGE_H, art }
}
// A soft pale glow that stands behind Arceus, so it shows against the dark.
const AURA: Skin = {
  w: 100,
  h: 48,
  art: [`<ellipse cx="50" cy="26" rx="48" ry="22" fill="#bfe8ff" fill-opacity=".16"/><ellipse cx="50" cy="28" rx="34" ry="17" fill="#e6f8ff" fill-opacity=".2"/>`],
}
const FLAKE: Skin = { w: 1, h: 1, art: ['<rect width="1" height="1" fill="#ffffff" fill-opacity=".85"/>', '<rect width="1" height="1" fill="#dff2ff" fill-opacity=".6"/>'] }

export const iceFight = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2
  const edge = W * 0.08

  // ---- Backdrop (scripted at the end, once the length is known) -------------
  const cave = st.add(sky(W, '#081530', '#2c5c8e', 0.45), 0)
  const lights = st.add(aurora(W), 0)
  const back = st.add(spires(W, Math.floor(rand() * 1e6)), 0)
  const roof = st.add(icicles(W, Math.floor(rand() * 1e6)), 0)
  const ice = st.add(lake(W, Math.floor(rand() * 1e6)), 0, 0)
  const glints = Array.from({ length: Math.min(10, Math.ceil(W / 70)) }, () => st.add(SPARKLE, st.between(edge, W - edge), st.between(6, 36)))
  const nMist = Math.min(6, Math.ceil(W / 160))
  const mists = Array.from({ length: nMist }, (_, i) => st.add(MIST, ((i + 0.3) * W) / nMist, -14))

  // The cold before Arceus comes, ready behind everyone: a deep blue gloom and creeping frost.
  const gloom = st.add(veil(W, '#06123a', 0.4), 0)
  const rime = st.add(frost(W, Math.floor(rand() * 1e6)), 0)
  // Arceus and its pale aura come first too, so they stand behind everyone.
  const aura = st.add(AURA, 0, 0)
  const AR = st.big('arceus', K.arceus!, 1)

  // Crystal clusters on the ice: they shatter when a blow lands near them.
  const nC = clamp(Math.round(W / 80), 5, 12)
  const crystals = Array.from({ length: nC }, (_, i) => {
    const a = st.add(cluster(Math.floor(rand() * 1e6)), ((i + 0.5) / nC) * W - 7 + st.between(-10, 10), 0)
    a.showAt(0, 0)
    return { a, broken: -1 }
  })

  const spikesAll: ReturnType<typeof st.add>[] = []

  // ---- The cast ----------------------------------------------------------------
  const order = [...CAST]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  const marks = order.map((_, i) => W * (0.15 + i * 0.175))
  const cast: Mon[] = order.map((name, i) => st.big(name, K[name]!, (marks[i]! < mid ? -1 : 1) as Face, FLOAT[name] ?? 0))
  const markOf = new Map(cast.map((m, i) => [m, marks[i]!]))

  const floats = (m: Mon) => (FLOAT[m.mon] ?? 0) > 0
  const idleA = (m: Mon) => A(m, 'idle')
  const frameOf = (m: Mon, name = 'idle') => SP[m.mon]!.anim[name]![0]!
  const pose = (f: number): Anim => ({ seq: [f], ticks: [60] })
  const toward = (m: Mon, x: number): Face => (x >= m.cx ? 1 : -1)
  const front = (m: Mon) => m.cx + m.face * (m.body + 1)
  const chest = (m: Mon) => m.alt + m.head * 0.55
  const wait = (m: Mon, t: number) => {
    if (m.at < t) m.hold(idleA(m), t - m.at)
  }
  const settle = (who = cast) => {
    const t = Math.max(...who.map(m => m.at))
    for (const m of who) wait(m, t)
    return t
  }
  const look = (m: Mon, x: number) => m.turnTo(toward(m, x))
  // Room to be pushed `dir`-wards: never past a neighbour's mark or the strip's edge.
  const room = (m: Mon, dir: Face) => {
    const mine = markOf.get(m)!
    const lim =
      dir === 1
        ? Math.min(W - edge, ...cast.filter(o => markOf.get(o)! > mine).map(o => markOf.get(o)! - 12))
        : Math.max(edge, ...cast.filter(o => markOf.get(o)! < mine).map(o => markOf.get(o)! + 12))
    return Math.max(0, dir === 1 ? lim - m.cx - m.body * 0.5 : m.cx - m.body * 0.5 - lim)
  }

  // ---- Effects ---------------------------------------------------------------------

  // Crystals near `cx` shatter at `at` into shards.
  const shatter = (cx: number, at: number) => {
    for (const c of crystals) {
      if (c.broken >= 0 || Math.abs(c.a.cx - cx) > 16) continue
      c.broken = at
      c.a.waitUntil(at)
      c.a.hide()
      debris(st, SHARD, c.a.cx, 6, at, 4, 18)
    }
  }
  const boom = (s: Skin, cx: number, alt: number, at: number) => {
    const p = st.add(s, cx - s.w / 2, Math.max(-s.h * 0.25, alt - s.h / 2))
    p.waitUntil(at)
    p.once(BOOM)
    p.hide()
    shatter(cx, at)
  }
  const puffAt = (s: Skin, cx: number, alt: number, at: number, rise = 6) => {
    const p = st.add(s, cx - s.w / 2, alt)
    p.waitUntil(at)
    p.glide(p.x, alt + rise, 0.6, PUFF_OUT)
    p.hide()
  }
  // A flash over `m` as a blow lands at `at` (white unless `color`), then its hurt pose and a shove.
  const flinch = (m: Mon, at: number, push: number, dir: Face, color = '#ffffff', flashes = 2) => {
    wait(m, at)
    const ov = st.add(tintOf(m.mon, color), m.x, m.alt)
    ov.turnTo(m.face)
    for (let k = 0; k < flashes; k++) {
      ov.showAt(at + k * 0.12, frameOf(m, 'hurt'))
      ov.showAt(at + k * 0.12 + 0.06, -1)
    }
    ov.waitUntil(at + flashes * 0.12)
    m.hold(pose(frameOf(m, 'hurt')), 0.35)
    const d = Math.min(push, room(m, dir))
    if (d > 1) m.moveTo(m.x + dir * d, 100, pose(frameOf(m, 'hurt')), 1, 0, m.face)
  }
  // Frosted over: it flickers pale blue and stiff for `secs`.
  const frostBite = (m: Mon, at: number, secs: number) => {
    wait(m, at)
    const ov = st.add(tintOf(m.mon, '#bfefff', 0.6), m.x, m.alt)
    ov.turnTo(m.face)
    for (let t = at, i = 0; t < at + secs - 1e-6; t += 0.15, i++) ov.showAt(t, i % 3 === 2 ? -1 : frameOf(m, 'hurt'))
    ov.showAt(at + secs, -1)
    ov.waitUntil(at + secs)
    m.hold(pose(frameOf(m, 'hurt')), secs)
    puffAt(FROST_PUFF, m.cx, m.alt + m.head * 0.4, at)
  }
  // A shot of `s` from centre (x, alt) to (toX, toAlt); resolves to its arrival.
  const fly = (s: Skin, x: number, alt: number, toX: number, toAlt: number, at: number, speed: number, face: Face, a: Anim = loop(s.art.length, 4)) => {
    const p = st.add(s, x - s.w / 2, alt - s.h / 2)
    p.turnTo(face)
    p.waitUntil(at)
    p.glide(toX - s.w / 2, toAlt - s.h / 2, Math.hypot(toX - x, toAlt - alt) / speed, a)
    p.hide()
    return p.at
  }
  // A beam from `S`'s mouth to `toX`, growing out at `at` and held `secs`; resolves when it reaches.
  const ray = (S: Mon, toX: number, at: number, secs: number, core: string, rim: string) => {
    const dir = S.face
    const x0 = front(S)
    const G = Math.max(16, Math.abs(toX - x0))
    const steps = 8
    const b = st.add(beam(G, steps, core, rim), dir === 1 ? x0 : x0 - G, chest(S) + S.head * 0.1 - 6.5)
    b.turnTo(dir)
    b.waitUntil(at)
    b.once(seq(Array.from({ length: steps }, (_, i) => i * 2), 1))
    const land = b.at
    b.hold(seq([(steps - 1) * 2, (steps - 1) * 2 + 1], 3), secs)
    b.hide()
    return land
  }
  // `X` gets clear: a hop back, or (floating) a bob up and down.
  const dodge = (X: Mon, at: number, dir: Face) => {
    wait(X, at - 0.3)
    if (floats(X)) {
      X.glide(X.x, X.alt + 8, 0.3, idleA(X))
      X.glide(X.x, FLOAT[X.mon]!, 0.35, idleA(X))
    } else X.hop(idleA(X), 9, 0.5, X.x + dir * Math.min(10, room(X, dir)))
  }
  const offEdge = (S: Mon) => (S.face === 1 ? W + 4 : -4)

  // ---- Moves -----------------------------------------------------------------------

  type Move = (S: Mon, X: Mon, hit: boolean) => void
  // Glaceon: Ice Shard, three quick sharp shards.
  const iceShard: Move = (S, X, hit) => {
    const dir = S.face
    S.once(A(S, 'shoot'))
    let land = Infinity
    for (let i = 0; i < 3; i++) {
      const toX = hit ? X.cx - dir * X.body * 0.3 : X.cx + dir * W
      const t = fly(ICE_SHARD, front(S), chest(S), toX, chest(X) + (i - 1) * 3, S.at - 0.15 + i * 0.08, 320, dir)
      if (hit) {
        boom(BURST_S, toX, chest(X) + (i - 1) * 3, t)
        land = Math.min(land, t)
      }
    }
    if (hit) flinch(X, land, 10, dir, '#ffffff', 3)
    else dodge(X, S.at + 0.1, dir)
  }
  // Alolan Ninetales: Blizzard, a squall that sweeps over the foe.
  const blizzard: Move = (S, X, hit) => {
    const dir = S.face
    S.once(A(S, 'shoot'))
    const at = S.at - 0.1
    const p = st.add(BLIZZARD, front(S) - BLIZZARD.w / 2, 2)
    p.turnTo(dir)
    p.waitUntil(at)
    p.glide(X.cx - BLIZZARD.w / 2 + dir * 6, 2, Math.abs(X.cx - front(S)) / 150, loop(3, 3))
    const land = p.at
    p.hold(loop(3, 3), 0.8)
    p.glide(p.x + dir * 30, 4, 0.4, loop(3, 3))
    p.hide()
    if (hit) {
      frostBite(X, land, 1)
      const d = Math.min(14, room(X, dir))
      if (d > 1) X.moveTo(X.x + dir * d, 40, pose(frameOf(X, 'hurt')), 1, 0, X.face)
    } else dodge(X, land, dir)
    S.hold(idleA(S), Math.max(0, land - S.at))
  }
  // Glaceon: Mirror Coat. The foe's shot strikes a shimmering coat and comes back twice as hard.
  const mirrorCoat: Move = (G, X) => {
    look(X, G.cx)
    look(G, X.cx)
    wait(X, G.at)
    const coat = mirror(Math.ceil(G.body * 2 + 10), Math.ceil(G.head + 6))
    const c = st.add(coat, G.cx - coat.w / 2, G.alt - 2)
    c.waitUntil(G.at)
    G.hold(A(G, 'pose'), 0.5)
    c.hold(loop(3, 4), 0.5)
    X.once(A(X, 'shoot'))
    const orb = X.mon === 'froslass' ? SHADOW_BALL : FROST_ORB
    const contact = G.cx - X.face * (G.body + 4)
    const hitAt = fly(orb, front(X), chest(X), contact, chest(G), X.at - 0.1, 170, X.face)
    c.hold(loop(3, 4), Math.max(0, hitAt - c.at))
    st.spark(contact, chest(G), hitAt, true)
    const back = fly(once(`big${orb === SHADOW_BALL}`, () => scaled(orb, 1.4)), contact, chest(G), X.cx, chest(X), hitAt + 0.05, 230, (-X.face) as Face)
    c.hold(loop(3, 3), Math.max(0, back - c.at))
    c.hide()
    G.hold(idleA(G), Math.max(0, back - G.at))
    boom(BURST_M, X.cx, chest(X), back)
    flinch(X, back, 16, (-X.face) as Face, '#ffd6f0', 3)
  }
  // Mamoswine: Icicle Crash, icicles dropping from the roof onto the foe.
  const icicleCrash: Move = (S, X, hit) => {
    S.hold(A(S, 'shoot'), 0.5)
    const at = S.at
    let land = Infinity
    for (let i = 0; i < 4; i++) {
      const x = (hit ? X.cx : X.cx + S.face * (X.body + 14)) + (i - 1.5) * 6
      const top = hit ? X.alt + X.head * 0.6 : 0
      const p = st.add(ICICLE, x - ICICLE.w / 2, STAGE_H)
      p.waitUntil(at + i * 0.12)
      p.glide(p.x, top, 0.35, still)
      p.hide()
      boom(BURST_S, x, top + 2, p.at)
      land = Math.min(land, p.at)
    }
    if (hit) flinch(X, land, 6, S.face, '#ffffff', 3)
    else dodge(X, land, S.face)
    S.hold(idleA(S), 0.3)
  }
  // Mamoswine: Earthquake. Everyone on the ice is shaken and struck; the floaters hover over it.
  const earthquake: Move = S => {
    S.hop(idleA(S), 6, 0.35)
    const at = S.at
    S.hold(A(S, 'attack'), 0.9)
    const c = st.add(CRACK, S.cx - CRACK.w / 2, 0)
    c.waitUntil(at)
    c.once(seq([0, 1, 2], 4))
    c.hold(seq([2], 60), 1.5)
    c.hide()
    for (const m of cast) {
      if (m === S) continue
      wait(m, at)
      if (floats(m)) {
        m.hold(idleA(m), 0.9)
        continue
      }
      for (let i = 0; i < 4; i++) m.hop(pose(frameOf(m, 'hurt')), 2, 0.15)
      flinch(m, m.at, 0, toward(m, S.cx) === 1 ? -1 : 1, '#ffffff', 1)
      puffAt(SNOW_PUFF, m.cx, 0, at + 0.1)
      shatter(m.cx, at + 0.2)
    }
    puffAt(SNOW_PUFF, S.cx - 10, 0, at)
    puffAt(SNOW_PUFF, S.cx + 10, 0, at + 0.1)
  }
  // Mamoswine: Ice Fang, a charge and a freezing bite.
  const iceFang: Move = (S, X, hit) => {
    const home = S.cx
    const dir = S.face
    const contact = X.cx - dir * (X.body + S.body * 0.6)
    goC(S, hit ? contact : contact - dir * 8, 200, A(S, 'walk'), 2.5, 0, dir)
    S.once(A(S, 'attack'))
    const t = S.at - 0.2
    if (hit) {
      boom(BURST_M, X.cx - dir * X.body * 0.5, chest(X), t)
      frostBite(X, t, 0.7)
    } else dodge(X, t, dir)
    goC(S, home, 120, A(S, 'walk'), 1.5, 0, dir)
  }
  // Froslass: Ice Beam, freezing where it strikes.
  const iceBeam: Move = (S, X, hit) => {
    S.once(A(S, 'shoot'))
    const land = ray(S, hit ? X.cx - S.face * X.body * 0.3 : offEdge(S), S.at - 0.1, 0.7, '#dff8ff', '#5fc8ff')
    S.hold(A(S, 'shoot'), 0.8)
    if (hit) {
      boom(BURST_M, X.cx, chest(X), land)
      frostBite(X, land, 1.1)
    } else dodge(X, land, S.face)
  }
  // Froslass: Shadow Ball, a dark crackling orb.
  const shadowBall: Move = (S, X, hit) => {
    S.hold(A(S, 'twirl'), 0.5)
    S.once(A(S, 'shoot'))
    const toX = hit ? X.cx : X.cx + S.face * W
    const t = fly(SHADOW_BALL, front(S), chest(S), toX, chest(X), S.at - 0.15, 170, S.face)
    if (hit) {
      boom(DARK_BURST, toX, chest(X), t)
      flinch(X, t, 14, S.face, '#6a3fa0', 3)
    } else dodge(X, S.at + Math.abs(X.cx - S.cx) / 170 - 0.1, S.face)
  }
  // Froslass: Ominous Wind, dark gusts that shove the foe back.
  const ominousWind: Move = (S, X) => {
    S.hold(A(S, 'twirl'), 0.6)
    const at = S.at
    for (let i = 0; i < 3; i++) fly(GUST, front(S), chest(S) + (i - 1) * 6, X.cx + S.face * 20, chest(X) + (i - 1) * 6, at + i * 0.12, 180, S.face)
    const land = at + Math.abs(X.cx - S.cx) / 180
    S.hold(idleA(S), 0.6)
    flinch(X, land, 18, S.face, '#6a3fa0', 2)
  }
  // Glaceon: Freeze-Dry, a cloud of freezing mist round the foe.
  const freezeDry: Move = (S, X, hit) => {
    S.once(A(S, 'shoot'))
    const at = S.at - 0.1
    for (let i = 0; i < 3; i++) {
      const p = st.add(FROST_PUFF, front(S) - FROST_PUFF.w / 2, chest(S) - 6)
      p.waitUntil(at + i * 0.12)
      p.glide(X.cx - FROST_PUFF.w / 2 + st.between(-5, 5), chest(X) - 6 + st.between(-3, 3), Math.abs(X.cx - S.cx) / 140, PUFF_OUT)
      p.hide()
    }
    const land = at + Math.abs(X.cx - S.cx) / 140
    if (hit) frostBite(X, land, 1.2)
    else dodge(X, land, S.face)
  }
  // Alolan Ninetales: Moonblast. It rears, a pale moon gathers, and it flies.
  const moonblast: Move = (S, X, hit) => {
    S.hold(A(S, 'rear'), 0.6)
    const m = st.add(MOON, front(S) - MOON.w / 2, chest(S) + 2)
    m.waitUntil(S.at - 0.5)
    m.hold(loop(MOON.art.length, 4), 0.45)
    m.hide()
    S.once(A(S, 'shoot'))
    const toX = hit ? X.cx : X.cx + S.face * W
    const t = fly(MOON, front(S), chest(S) + 2 + MOON.h / 2, toX, chest(X), S.at - 0.2, 160, S.face)
    if (hit) {
      boom(PINK_BURST, toX, chest(X), t)
      flinch(X, t, 14, S.face, '#ffc4ec', 3)
    } else dodge(X, S.at + Math.abs(X.cx - S.cx) / 160 - 0.2, S.face)
  }
  // Alolan Ninetales: Dazzling Gleam, a flare of light that sears the foe.
  const dazzlingGleam: Move = (S, X, hit) => {
    S.hold(A(S, 'rear'), 0.5)
    const at = S.at
    for (let i = 0; i < 2; i++) {
      const g = st.add(GLEAM, S.cx - GLEAM.w / 2, chest(S) - GLEAM.h / 2)
      g.waitUntil(at + i * 0.25)
      g.once(loop(4, 4))
      g.hide()
    }
    S.hold(A(S, 'rear'), 0.5)
    const land = at + 0.15
    if (hit && Math.abs(X.cx - S.cx) < 90) {
      st.spark(X.cx - S.face * X.body * 0.4, chest(X), land, true)
      flinch(X, land, 10, S.face, '#fff0fa', 4)
    } else {
      // Out of reach: a beam of the gleam goes after it.
      const t = ray(S, hit ? X.cx - S.face * X.body * 0.3 : offEdge(S), land, 0.4, '#ffffff', '#ffb0e0')
      if (hit) flinch(X, t, 12, S.face, '#fff0fa', 3)
      else dodge(X, t, S.face)
    }
  }
  // Alolan Ninetales: Aurora Veil. A curtain of light rises, and the foe's charge bounces off it.
  const auroraVeil: Move = (S, X) => {
    look(X, S.cx)
    S.hold(A(S, 'rear'), 0.5)
    const V = once(`veil${S.mon}`, () => veilOf(10, Math.ceil(S.head + 8)))
    const v = st.add(V, S.cx + S.face * (S.body + 4) - V.w / 2, 0)
    v.waitUntil(S.at - 0.3)
    v.hold(loop(3, 5), 2.4)
    v.hide()
    const home = X.cx
    const wall = v.cx - X.face * (V.w / 2)
    const contact = wall - X.face * X.body
    wait(X, S.at)
    goC(X, contact, 190, A(X, 'walk'), 2.5, 0, X.face)
    st.spark(wall, chest(X), X.at, true)
    flinch(X, X.at, 0, (-X.face) as Face, '#dff6ff', 2)
    goC(X, home, 120, pose(frameOf(X, 'hurt')), 1, 0, X.face)
    S.hold(idleA(S), Math.max(0, v.at - S.at))
  }
  // Abomasnow: Wood Hammer. A lumbering charge and a crushing swing; the recoil stings it too.
  const woodHammer: Move = (S, X, hit) => {
    const home = S.cx
    const dir = S.face
    const contact = X.cx - dir * (X.body + S.body + 4)
    goC(S, hit ? contact : contact - dir * 10, 150, A(S, 'walk'), 2, 0, dir)
    S.once(A(S, 'strike'))
    const t = S.at - 0.15
    if (hit) {
      boom(WOOD_BURST, X.cx - dir * X.body * 0.4, chest(X), t)
      flinch(X, t, 18, dir, '#c8e890', 3)
      flinch(S, t + 0.1, 0, (-dir) as Face, '#ffffff', 2)
    } else dodge(X, t, dir)
    goC(S, home, 90, A(S, 'walk'), 1.5, 0, dir)
  }
  // Abomasnow: Ice Punch, a frost-wrapped fist.
  const icePunch: Move = (S, X, hit) => {
    const home = S.cx
    const dir = S.face
    const contact = X.cx - dir * (X.body + S.body * 0.8)
    goC(S, hit ? contact : contact - dir * 8, 170, A(S, 'walk'), 2, 0, dir)
    S.once(A(S, 'attack'))
    const t = S.at - 0.2
    if (hit) {
      boom(BURST_M, X.cx - dir * X.body * 0.5, chest(X), t)
      frostBite(X, t, 0.8)
    } else dodge(X, t, dir)
    goC(S, home, 110, A(S, 'walk'), 1.5, 0, dir)
  }
  // Abomasnow: Avalanche, a pile of ice blocks crashing down on the foe.
  const avalanche: Move = (S, X, hit) => {
    S.hold(A(S, 'rear'), 0.6)
    const at = S.at
    const base = hit ? X.cx : X.cx + S.face * (X.body + 16)
    for (let i = 0; i < 5; i++) {
      const x = base + (i - 2) * 6 + st.between(-2, 2)
      const top = hit ? X.alt + X.head * (0.3 + (i % 3) * 0.2) : (i % 3) * 5
      const p = st.add(BLOCK, x - BLOCK.w / 2, STAGE_H)
      p.waitUntil(at + i * 0.1)
      p.glide(p.x, top, 0.3, still)
      p.hold(still, 0.6 - i * 0.05)
      p.hide()
      debris(st, SHARD, x, top + 3, p.at, 2, 12)
    }
    puffAt(SNOW_PUFF, base, 0, at + 0.4)
    if (hit) flinch(X, at + 0.3, 8, S.face, '#ffffff', 4)
    else dodge(X, at + 0.2, S.face)
    shatter(base, at + 0.4)
    S.hold(idleA(S), 0.4)
  }
  const MOVES: Record<string, Move[]> = {
    glaceon: [iceShard, freezeDry, mirrorCoat],
    alolaNinetales: [blizzard, moonblast, dazzlingGleam, auroraVeil],
    froslass: [iceBeam, shadowBall, ominousWind],
    mamoswine: [icicleCrash, earthquake, iceFang],
    abomasnow: [woodHammer, icePunch, avalanche],
  }

  // ---- The fight ----------------------------------------------------------------

  // They arrive from both sides and square up, glaring every which way.
  cast.forEach((m, i) => {
    m.waitUntil(i * 0.5)
    goC(m, markOf.get(m)!, 70, A(m, 'walk'))
  })
  settle()
  for (const m of cast) {
    look(m, mid)
    m.hold(idleA(m), 0.3)
    m.hop(idleA(m), 4)
  }
  settle()

  // One exchange: S turns on X with a move of its own.
  const used = new Map<Mon, number>()
  const exchange = (S: Mon, X: Mon) => {
    look(S, X.cx)
    look(X, S.cx)
    const list = MOVES[S.mon]!
    const n = used.get(S) ?? 0
    // Each works through its moves before repeating, so all of them show.
    const move = list[(n + Math.floor(rand() * 2)) % list.length]!
    used.set(S, n + 1)
    move(S, X, rand() < 0.8)
  }
  // Back to its mark when the fight has pushed it about.
  const regroup = () => {
    for (const m of cast) if (Math.abs(m.cx - markOf.get(m)!) > 10) goC(m, markOf.get(m)!, 70, A(m, 'walk'), 1.4, 0, m.face)
  }
  const near = (S: Mon) => {
    const others = cast.filter(o => o !== S).sort((a, b) => Math.abs(a.cx - S.cx) - Math.abs(b.cx - S.cx))
    return others[rand() < 0.65 ? 0 : 1]!
  }
  const shuffled = () => [...cast].sort(() => rand() - 0.5)

  // First, one at a time: every fighter gets a turn.
  for (const S of shuffled()) {
    exchange(S, near(S))
    settle()
    regroup()
    for (const m of cast) m.hold(idleA(m), st.between(0.2, 0.4))
    settle()
  }
  // Then it boils over: two fights at once.
  const rounds = Math.max(3, Math.min(4, Math.round(W / 250)))
  for (let r = 0; r < rounds; r++) {
    const [a, b, c, d] = shuffled()
    exchange(a!, b!)
    exchange(c!, d!)
    settle()
    regroup()
    settle()
  }

  // ---- Arceus -----------------------------------------------------------------

  const tCold = settle()
  // The cold: the light sinks blue, frost creeps in, snow thickens, everyone shivers.
  gloom.waitUntil(tCold)
  gloom.once(seq([0, 1, 2, 3], 18))
  rime.waitUntil(tCold + 0.4)
  rime.once(seq([0, 1], 48))
  for (const m of cast) {
    m.hold(idleA(m), 0.4)
    for (let i = 0; i < 6; i++) m.hop(idleA(m), 1, 0.12)
  }
  // A pillar of light breaks through the roof, and Arceus descends in it.
  // It lands in the gap between the two middle fighters, either side of centre.
  const ax = clamp(W * (rand() < 0.5 ? 0.4125 : 0.5875), edge + AR.w / 2, W - edge - AR.w / 2)
  const pillar = (at: number, secs: number) => {
    const p = st.add(PILLAR, ax - PILLAR.w / 2, 0)
    p.waitUntil(at)
    p.once(seq([0, 1, 2, 3], 5))
    p.hold(seq([3, 4], 6), secs)
    p.once(seq([3, 2, 1, 0], 5))
    p.hide()
    for (let i = 0; i < 4; i++) {
      const tw = st.add(SILVER, ax + st.between(-16, 12), st.between(6, 40))
      tw.waitUntil(at + 0.3 + (i * secs) / 4)
      tw.hold(loop(2, 6), 0.5)
      tw.hide()
    }
  }
  const tLight = tCold + 1.4
  pillar(tLight, 2.6)
  for (const m of cast) {
    wait(m, tLight + 0.2)
    look(m, ax)
    m.hold(idleA(m), 0.2)
    // Those beside where it will land back away, awed, still facing it.
    const dir: Face = m.cx < ax ? -1 : 1
    const short = AR.body + m.w * 0.45 + 4 - Math.abs(m.cx - ax)
    const d = Math.min(short, room(m, dir) + m.body * 0.5)
    if (d > 1) m.moveTo(m.x + dir * d, 25, A(m, 'walk'), 0.6, 0, m.face)
  }
  AR.waitUntil(tLight + 0.4)
  AR.teleport(ax - AR.w / 2, STAGE_H + 4)
  AR.turnTo(-1)
  AR.glide(ax - AR.w / 2, 0, 2.2, idleA(AR))
  for (const d of [-1, 1]) puffAt(MIST, ax + d * 18, -8, AR.at - 0.1, 4)
  AR.hold(idleA(AR), 0.5)

  // Its call: rings of cold light; everyone stops dead.
  const tCall = AR.at
  AR.hold(A(AR, 'pose'), 1.2)
  for (let i = 0; i < 3; i++) {
    const r = st.add(CALL, AR.cx - CALL.w / 2, AR.head * 0.7 - CALL.h / 2)
    r.waitUntil(tCall + i * 0.35)
    r.once(loop(5, 4))
    r.hide()
  }
  for (const m of cast) {
    wait(m, tCall + 0.2)
    look(m, AR.cx)
    const ov = st.add(tintOf(m.mon, '#ffffff'), m.x, m.alt)
    ov.turnTo(m.face)
    ov.showAt(tCall + 0.2, frameOf(m))
    ov.showAt(tCall + 0.3, -1)
    ov.waitUntil(tCall + 0.3)
    m.hold(pose(frameOf(m)), 1.2)
  }

  // Judgment. Arceus gathers the cold: its charge flickering, a wheel of light
  // turning about it, motes of cold drawn into an orb that swells over its back...
  const SPECIAL = SP.arceus!.anim.special!
  const tGather = AR.at
  AR.hold(A(AR, 'charge'), 1.9)
  const wheel = st.add(WHEEL, AR.cx - WHEEL.w / 2, AR.head * 0.55 - WHEEL.h / 2)
  wheel.waitUntil(tGather)
  wheel.hold(loop(4, 3), 1.9)
  wheel.hide()
  const ox = AR.cx - AR.face * AR.w * 0.1
  const oAlt = Math.min(STAGE_H - JUDG_ORB_BIG.h / 2 - 1, AR.head + 1)
  for (let i = 0; i < 16; i++) {
    const fx = ox + st.between(-80, 80)
    fly(MOTE, fx, st.between(2, STAGE_H - 4), ox, oAlt, tGather + i * 0.08, st.between(110, 160), fx < ox ? 1 : -1, loop(2, 4))
  }
  const orbs = [JUDG_ORB, JUDG_ORB_MID, JUDG_ORB_BIG]
  orbs.forEach((o, i) => {
    const p = st.add(o, ox - o.w / 2, oAlt - o.h / 2)
    p.waitUntil(tGather + 0.4 + i * 0.5)
    p.hold(loop(o.art.length, 3), i < 2 ? 0.5 : 1)
    if (i === 2) p.glide(p.x, STAGE_H + 6, 0.3, loop(o.art.length, 3))
    p.hide()
  })
  // ...then rears and hurls it up through the roof, a streak of light behind it.
  AR.once(A(AR, 'special'))
  const tUp = tGather + 2.2
  const streak = st.add(STREAK, ox - STREAK.w / 2, 0)
  streak.waitUntil(tUp - 0.2)
  streak.once(seq([0, 1, 2], 4))
  streak.hide()
  // The roof lights up from above, and the cave flashes white.
  const glowTop = st.add(skyGlow(W), 0)
  glowTop.waitUntil(tUp)
  glowTop.once(seq([0, 1, 2, 3], 5))
  const flash = st.add(veil(W, '#ffffff', 0.55), 0)
  flash.waitUntil(tUp + 0.35)
  flash.showAt(tUp + 0.35, 3)
  flash.once(seq([3, 2, 1, 0], 4))
  flash.hide()

  // Countless shafts of icy light rain down along the ice in waves, each
  // wave one volley; the last rings every fighter.
  const tRain = tUp + 0.6
  const GAP = 0.55
  const clear = (x: number) => {
    const hit = cast.find(m => Math.abs(m.cx - x) < m.body + 5)
    return hit ? hit.cx + (x < hit.cx ? -1 : 1) * (hit.body + 7) : x
  }
  const perVolley = clamp(Math.round(W / 70), 6, 24)
  const waves: number[][] = [0, 1, 2].map(() => Array.from({ length: perVolley }, () => clear(st.between(edge * 0.6, W - edge * 0.6))))
  waves.push(cast.flatMap(m => [m.cx - m.body - 7, m.cx + m.body + 7]))
  let lastStrike = tRain
  const struck: number[] = []
  waves.forEach((xs, v) => {
    const delays = xs.map(() => Math.floor(rand() * 3))
    const V = volley(W, xs, delays)
    const at = tRain + v * GAP
    const p = st.add(V, 0)
    p.waitUntil(at)
    p.once(seq(V.art.map((_, k) => k), 2))
    p.hide()
    // Each shaft strikes on its 5th frame.
    xs.forEach((x, i) => {
      const hitAt = at + (delays[i]! + 4) * 2 * TICK
      shatter(x, hitAt)
      lastStrike = Math.max(lastStrike, hitAt)
    })
    if (v === 1) boom(BURST_M, ax, STAGE_H - 10, at + 0.2)
    struck.push(...xs)
    // Spikes burst up where this volley struck.
    const g = st.add(spikeField(W, xs), 0)
    g.waitUntil(at + 8 * TICK)
    g.once(seq([0, 1, 2], 3))
    spikesAll.push(g)
  })
  // Arceus holds the rear through the storm, sparkling, rising a little.
  AR.glide(AR.x, 3, 0.4, { seq: [SPECIAL[2]!, SPECIAL[3]!], ticks: [8] })
  AR.hold({ seq: [SPECIAL[2]!, SPECIAL[3]!], ticks: [8] }, Math.max(0, lastStrike - AR.at))
  AR.glide(AR.x, 0, 0.4, idleA(AR))
  // The last volley pins each fighter; it cowers, and the ice seals it.
  let thaw = tRain
  const tSeal = tRain + 3 * GAP + 10 * TICK
  for (const m of cast) {
    wait(m, tRain)
    m.hold(pose(frameOf(m, 'hurt')), Math.max(0, tSeal - m.at))
    const B = iceBlock(Math.ceil(m.body * 2 + 8), Math.ceil(m.head + 6))
    const b = st.add(B, m.cx - B.w / 2, m.alt)
    b.waitUntil(tSeal)
    b.once(seq([0, 1], 4))
    b.hold(seq([1], 60), 1.6)
    b.hold(seq([2], 60), 0.5)
    b.once(seq([3], 6))
    b.hide()
    debris(st, SHARD, m.cx, m.alt + m.head * 0.5, b.at, 3, 20)
    m.hold(pose(frameOf(m, 'hurt')), Math.max(0, b.at - m.at))
    thaw = Math.max(thaw, b.at)
  }
  // A last flash as the ice seals them; the light from the roof fades.
  const seal = st.add(veil(W, '#eafcff', 0.4), 0)
  seal.waitUntil(tSeal)
  seal.showAt(tSeal, 3)
  seal.once(seq([3, 2, 1, 0], 5))
  seal.hide()
  glowTop.hold(seq([3], 60), Math.max(0, tSeal + 0.3 - glowTop.at))
  glowTop.once(seq([3, 2, 1, 0], 8))
  glowTop.hide()
  AR.hold(idleA(AR), Math.max(0, thaw - AR.at) + 0.6)
  // The spikes melt away as the ice cracks.
  for (const g of spikesAll) {
    g.hold(seq([2], 60), Math.max(0, thaw - g.at))
    g.once(seq([1, 0], 4))
    g.hide()
  }
  // New crystals have grown where the old ones shattered.
  for (const c of crystals) {
    if (c.broken < 0) continue
    c.a.waitUntil(thaw)
    c.a.showAt(thaw, 0)
    const tw = st.add(SPARKLE, c.a.cx - 2, 8)
    tw.waitUntil(thaw)
    tw.hold(loop(2, 6), 0.6)
    tw.hide()
  }

  // Calmed: they bow low to Arceus and go their separate ways.
  for (const m of cast) {
    wait(m, thaw + 0.3)
    look(m, AR.cx)
    if (m.mon === 'glaceon') m.hold(A(m, 'pose'), 0.6)
    else if (floats(m)) m.glide(m.x, m.alt - 3, 0.4, idleA(m))
    else m.hop(idleA(m), 1, 0.4)
    m.hold(idleA(m), 0.5)
    if (floats(m)) m.glide(m.x, FLOAT[m.mon]!, 0.3, idleA(m))
  }
  settle()
  cast.forEach((m, i) => {
    m.waitUntil(m.at + i * 0.3)
    const away: Face = m.cx < mid ? -1 : 1
    m.moveTo(away === 1 ? W + 6 : -m.w - 6, 50, A(m, 'walk'))
    m.hide()
  })
  // Arceus looks round once, and rises back up the column of light.
  AR.hold(idleA(AR), 1.2)
  AR.turnTo(1)
  AR.hold(idleA(AR), 0.8)
  AR.turnTo(-1)
  AR.waitUntil(Math.max(AR.at + 0.6, Math.max(...cast.map(m => m.at)) - 2.4))
  pillar(AR.at, 2.2)
  AR.hold(A(AR, 'pose'), 0.6)
  AR.glide(AR.x, STAGE_H + 4, 1.8, idleA(AR))
  AR.hide()

  // The aura follows Arceus wherever it shows.
  for (const k of AR.moves) aura.moves.push({ t: k.t, v: [k.v[0] + (AR.w - AURA.w) / 2, k.v[1]] })
  for (const k of AR.frames) aura.frames.push({ t: k.t, v: k.v < 0 ? -1 : 0 })

  // ---- The backdrop through it all -------------------------------------------
  const end = AR.at + 0.8
  gloom.hold(seq([3], 60), Math.max(0, AR.at - 2 - gloom.at))
  gloom.once(seq([2, 1, 0], 18))
  gloom.hide()
  rime.hold(seq([1], 60), Math.max(0, AR.at - 1 - rime.at))
  rime.once(seq([0], 24))
  rime.hide()
  cave.once(seq([0, 1, 2, 3], 12))
  cave.hold(seq([3], 60), Math.max(0, end - 0.6 - cave.at))
  cave.once(seq([2, 1, 0], 10))
  cave.hide()
  for (const a of [back, roof, ice]) {
    a.showAt(0, 0)
    a.waitUntil(end)
    a.hide()
  }
  lights.hold(loop(3, 40), end)
  lights.hide()
  for (const c of crystals) {
    c.a.waitUntil(end)
    c.a.hide()
  }
  for (const g of glints) {
    for (let t = st.between(0, 3); t < end - 1; t += st.between(2, 5)) {
      g.waitUntil(t)
      g.teleport(st.between(edge, W - edge), st.between(6, 36))
      g.hold(loop(2, 6), 0.5)
      g.hide()
    }
  }
  mists.forEach((m, i) => {
    m.showAt(0, 3)
    for (let t = 0; t < end - 4; t += 4) m.glide(m.x + (i % 2 ? 12 : -12), -14, 4)
    m.hide()
  })
  // Snow drifting down, thick and wind-driven until the ice cracks.
  for (let t = 0.2; t < end - 2; ) {
    const storm = t > tCold && t < thaw
    const f = st.add(FLAKE, st.between(0, W + (storm ? 30 : 0)), STAGE_H)
    f.waitUntil(t)
    f.glide(f.x + (storm ? st.between(-40, -10) : st.between(-8, 8)), 0, storm ? st.between(1, 1.6) : st.between(3, 4.5), loop(2, 20))
    f.hide()
    t += storm ? st.between(0.08, 0.16) : st.between(0.3, 0.6)
  }
  return st.done()
}
