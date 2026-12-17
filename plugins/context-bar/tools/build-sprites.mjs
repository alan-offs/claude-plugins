// Converts the sprite sheets in assets/<mon>/ into hooks/sprites.ts: each unique
// frame once, as one stroked SVG path per colour (pixel runs), so the band draws
// pure vectors and no embedded image. Only one row per animation is kept (right-
// facing unless named otherwise): the stage flips a sprite to face left.
// Frame sizes and timings come from each AnimData.xml. Run: node tools/build-sprites.mjs
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const root = new URL('..', import.meta.url)

// Minimal PNG decoder: 8-bit RGBA, non-interlaced (what the sheets are).
const decode = buf => {
  let off = 8
  let width = 0
  let height = 0
  const idat = []
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.toString('ascii', off + 4, off + 8)
    const data = buf.subarray(off + 8, off + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error('expected 8-bit RGBA, non-interlaced')
    } else if (type === 'IDAT') idat.push(data)
    off += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const bpp = 4
  const stride = width * bpp
  const out = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0
      let v = line[x]
      if (f === 1) v += a
      else if (f === 2) v += b
      else if (f === 3) v += (a + b) >> 1
      else if (f === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = v & 255
    }
  }
  return { width, height, px: (x, y) => out.subarray((y * width + x) * 4, (y * width + x) * 4 + 4) }
}

// Each animation: `file` (the AnimData name), `row` (2 faces right, 0 faces the
// viewer), and `cols` (all when absent; 'hit' picks the wind-up, rush, hit and
// return frames AnimData marks). `fw`/`fh` override AnimData's frame size, `dy`
// nudges a sheet whose art sits lower, and `ground` shifts it so its lowest
// pixel stands where the first animation's does, and `flat` does that for every
// frame (a jump drawn rising in its sheet, for the scene to lift instead). Every frame is placed by its centre
// (PMD's anchor), so animations from different sheets line up.
// A `flap` animation is built from one frame by re-drawing its wing (the pixels
// inside `wing`, frame coordinates) scaled about the shoulder row `pivot`.
const R = 2
const FRONT = 0
const MONS = {
  raichu: {
    id: '0026',
    anims: {
      walk: { file: 'Walk', fw: 40, fh: 48, row: R },
      idle: { file: 'Idle', fw: 40, fh: 56, row: R },
      idleFront: { file: 'Idle', fw: 40, fh: 56, row: FRONT },
      glance: { file: 'Idle', fw: 40, fh: 56, row: 1, cols: [0] },
      sit: { file: 'Sit', fw: 32, fh: 40, dy: -5, row: 0 },
    },
  },
  charizard: {
    id: '0006',
    anims: {
      // The fire-breathing flight pose (Shoot, right, frame 3), wings beating.
      flap: {
        file: 'Shoot', fw: 56, fh: 56, row: R, cols: [3],
        flap: { wing: { x0: 20, x1: 37, y1: 21 }, pivot: 22, scales: [1, 0.4, -0.9, 0.4] },
      },
    },
  },
  // Scene 1: the boxing match.
  machamp: {
    id: '0068',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R, cols: [0, 3, 6] },
      punch: { file: 'Punch', row: R, cols: 'hit' },
      hurt: { file: 'Hurt', row: R, cols: [1] },
      flex: { file: 'Charge', row: FRONT, cols: [0, 3, 6] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      // A deep crouch to the crowd stands in for the bow.
      bow: { file: 'Swing', row: FRONT, cols: [4], ground: true },
      front: { file: 'Idle', row: FRONT, cols: [0] },
      // The fight's other moves: `big` is its finisher (a flying kick), `hook` a
      // spinning back-elbow, `rush` a four-armed charge; `guard` its stance.
      big: { file: 'Kick', row: R, cols: [1, 2, 4, 6, 10, 12] },
      hook: { file: 'Swing', row: R, cols: [0, 2, 4, 5, 6, 8] },
      rush: { file: 'Attack', row: R, cols: [0, 3, 7, 9, 11, 12] },
      guard: { file: 'Charge', row: R, cols: [0, 4, 8] },
    },
  },
  hitmonchan: {
    id: '0107',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R },
      punch: { file: 'Punch', row: R, cols: 'hit' },
      hurt: { file: 'Hurt', row: R, cols: [1] },
      flex: { file: 'Charge', row: FRONT, cols: [0, 3, 6] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      bow: { file: 'Attack', row: FRONT, cols: [4], ground: true },
      front: { file: 'Idle', row: FRONT, cols: [0] },
      // `big` is the rising uppercut (its airborne frames left out, to fit the
      // strip), `hook` a spinning hook, `rush` a dashing flurry; `guard` its stance.
      big: { file: 'Uppercut', row: R, cols: [0, 2, 4, 5, 12, 14] },
      hook: { file: 'Swing', row: R, cols: [0, 2, 4, 5, 6, 8] },
      rush: { file: 'Attack', row: R, cols: [0, 3, 5, 6, 8, 10, 12] },
      guard: { file: 'Charge', row: R, cols: [0, 4, 8] },
    },
  },
  // Scene 2: the couple.
  nidoking: {
    id: '0034',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R },
      front: { file: 'Idle', row: FRONT, cols: [0] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
    },
  },
  nidoqueen: {
    id: '0031',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R, cols: [0, 1, 2, 3] },
      front: { file: 'Idle', row: FRONT, cols: [0] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
    },
  },
  // Scene 3: the rollout duel.
  donphan: {
    id: '0232',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R, cols: [0, 1, 2] },
      taunt: { file: 'Charge', row: R, cols: [0, 3, 6] },
      ball: { file: 'Special0', row: R },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  golem: {
    id: '0076',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R },
      taunt: { file: 'Charge', row: R, cols: [0, 3, 6] },
      ball: { file: 'Special0', row: R },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  // Scene 4: the race.
  rapidash: { id: '0078', anims: { walk: { file: 'Walk', row: R } } },
  ninetales: { id: '0038', anims: { walk: { file: 'Walk', row: R } } },
  tauros: { id: '0128', anims: { walk: { file: 'Walk', row: R } } },
  // Scene 5: the psychic duel.
  mew: {
    id: '0151',
    anims: {
      idle: { file: 'Idle', row: R },
      shoot: { file: 'Shoot', row: R, cols: [0, 3, 6, 9] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
      twirl: { file: 'Twirl', row: R, cols: [0, 2, 4, 6, 8] },
    },
  },
  mewtwo: {
    id: '0150',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R, cols: [0, 2, 4, 6] },
      shoot: { file: 'Shoot', row: R, cols: [0, 3, 6, 9] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
      charge: { file: 'Charge', row: R, cols: [0, 2, 4, 6] },
      pose: { file: 'Pose', row: R },
    },
  },
  // Scene 6: the fire fight, three stages each side.
  // Drawn larger in the scene, so no hurt frames (their tall flinch poses would
  // not fit the strip): a hit is a white flash and a shove instead. `roll` is
  // Flame Wheel; `charge` winds up (Eruption, a roar); `pose` cheers.
  cyndaquil: { id: '0155', anims: { ...fighter(), roll: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] }, charge: { file: 'Charge', row: R, cols: [0, 1] } } },
  quilava: { id: '0156', anims: { ...fighter(), roll: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] }, charge: { file: 'Charge', row: R, cols: [0, 1] } } },
  typhlosion: { id: '0157', anims: { ...fighter(), charge: { file: 'Charge', row: R, cols: [0, 1] }, pose: { file: 'Pose', row: R } } },
  charmander: { id: '0004', anims: { ...fighter({ shoot: 'Charge' }), pose: { file: 'Pose', row: R } } },
  charmeleon: { id: '0005', anims: { ...fighter(), pose: { file: 'Pose', row: R } } },
  charizardG: { id: '0006', dir: 'charizard', anims: { ...fighter(), charge: { file: 'Charge', row: R, cols: [0, 1] } } },
  // Scene 7: the haunting, and Hydreigon's Dark Pulse.
  gastly: {
    id: '0092',
    anims: {
      walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6, 8, 10] },
      idle: { file: 'Idle', row: R },
      front: { file: 'Idle', row: FRONT, cols: [0, 2, 4] },
      lick: { file: 'Lick', row: R, cols: [0, 3, 5, 8, 10] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  haunter: {
    id: '0093',
    anims: {
      walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6, 8] },
      idle: { file: 'Idle', row: R },
      front: { file: 'Idle', row: FRONT },
      lick: { file: 'Lick', row: R, cols: [0, 2, 3, 5, 7, 9] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  gengar: {
    id: '0094',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R, cols: [0, 1, 3, 5, 7] },
      front: { file: 'Idle', row: FRONT, cols: [0] },
      pose: { file: 'Pose', row: FRONT },
      laugh: { file: 'Charge', row: FRONT, cols: [0, 2, 4, 6, 8] },
      lick: { file: 'Shoot', row: R, cols: 'hit' },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  misdreavus: {
    id: '0200',
    anims: {
      walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6] },
      idle: { file: 'Idle', row: R, cols: [0, 2, 4, 6] },
      sing: { file: 'SpAttack', row: R, cols: [0, 3, 6, 9, 12, 14] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  drowzee: {
    id: '0096',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R },
      front: { file: 'Idle', row: FRONT, cols: [0] },
      wave: { file: 'Charge', row: R, cols: [0, 2, 4, 6, 8] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  hypno: {
    id: '0097',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R, cols: [0, 2, 4, 6] },
      front: { file: 'Idle', row: FRONT, cols: [0] },
      swing: { file: 'SpAttack', row: R, cols: [0, 3, 6, 10, 14, 18] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  hydreigon: {
    id: '0635',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R },
      front: { file: 'Idle', row: FRONT, cols: [0, 2, 4] },
      roar: { file: 'Charge', row: FRONT, cols: [0, 2, 4, 6, 8] },
      shoot: { file: 'Shoot', row: R, cols: [0, 2, 3, 5, 8] },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
    },
  },
  // Scene 8: the grass fight, three stages each side. No hurt frames (a hit
  // is a flash and a shove); `shoot` throws leaves or vines, `attack` tackles.
  bulbasaur: { id: '0001', anims: { ...grassFighter(), pose: { file: 'Pose', row: R } } },
  ivysaur: { id: '0002', anims: grassFighter() },
  venusaur: { id: '0003', anims: grassFighter() },
  chikorita: { id: '0152', anims: { ...grassFighter(), pose: { file: 'Pose', row: R } } },
  bayleef: { id: '0153', anims: grassFighter() },
  meganium: { id: '0154', anims: { ...grassFighter(), spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] } } },
  // Scene 9: the sea, and Magikarp's evolution.
  seadra: { id: '0117', anims: swimmer({ shoot: { file: 'Shoot', row: R, cols: [0, 1, 3, 6] } }) },
  tentacruel: { id: '0073', anims: swimmer({ shoot: { file: 'Shoot', row: R, cols: [0, 3, 7] }, slam: { file: 'Slam', row: R, cols: 'hit' } }) },
  seaking: { id: '0119', anims: swimmer({ attack: { file: 'Attack', row: R, cols: 'hit' } }) },
  starmie: { id: '0121', anims: swimmer({ shoot: { file: 'Shoot', row: R, cols: [0, 2, 5] }, spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] } }) },
  magikarp: { id: '0129', anims: swimmer({ attack: { file: 'Attack', row: R, cols: 'hit' } }) },
  gyarados: {
    id: '0130',
    anims: {
      // Gyarados's frames are big: few of each, so a chunk of the strip holds them.
      idle: { file: 'Idle', row: R, cols: [0, 1] },
      walk: { file: 'Walk', row: R, cols: [0, 2] },
      shoot: { file: 'Shoot', row: R, cols: [0, 2, 6] },
      charge: { file: 'Charge', row: R, cols: [0, 4, 8] },
    },
  },
  lapras: { id: '0131', anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R }, shoot: { file: 'Shoot', row: R, cols: [0, 2, 5] } } },
  // Scene 10: the electric brawl.
  pikachu: {
    id: '0025',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R, cols: [0, 1, 3] },
      shock: { file: 'Shock', row: R, cols: [0, 2, 4, 6, 8, 10] },
      attack: { file: 'Attack', row: R, cols: 'hit' },
      hurt: { file: 'Hurt', row: R, cols: [1] },
      pose: { file: 'Pose', row: R },
    },
  },
  electabuzz: {
    id: '0125',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R },
      punch: { file: 'Punch', row: R, cols: 'hit' },
      shoot: { file: 'Shoot', row: R, cols: [0, 2, 5] },
      charge: { file: 'Charge', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  magneton: {
    id: '0082',
    anims: {
      walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6] },
      idle: { file: 'Idle', row: R },
      shoot: { file: 'SpAttack', row: R, cols: [0, 1, 3, 5, 7] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  electrode: {
    id: '0101',
    anims: {
      walk: { file: 'Walk', row: R },
      idle: { file: 'Idle', row: R },
      spin: { file: 'Rotate', row: R, cols: [0, 2, 4, 6] },
      hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  // Scene 11: lifting the sleeping Snorlax off the road.
  snorlax: { id: '0143', anims: { sleep: { file: 'Sleep', row: 0 } } },
  hoppip: { id: '0187', anims: { walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6] } } },
  skiploom: { id: '0188', anims: { walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6] } } },
  jumpluff: { id: '0189', anims: { walk: { file: 'Hover', row: R, cols: [0, 2, 4, 6, 8] } } },
  tropius: { id: '0357', anims: { walk: { file: 'Hover', row: R, cols: [0, 3, 6, 9, 12] } } },
  pidgeot: { id: '0018', anims: { walk: { file: 'Walk', row: R } } },
  butterfree: { id: '0012', anims: { walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6, 8, 10] } } },
  // Scene 12: the tag-team battle of the legendary beasts. Big sprites keep
  // few frames, so a chunk of the strip holds them.
  suicune: {
    id: '0245',
    anims: {
      walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0] }, shoot: { file: 'Shoot', row: R, cols: [0, 1, 3] },
      special: { file: 'SpAttack', row: R, cols: [0, 4, 6, 9] }, attack: { file: 'Attack', row: R, cols: 'hit' }, charge: { file: 'Charge', row: R, cols: [0, 2, 4] },
    },
  },
  entei: {
    id: '0244',
    anims: {
      walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0] }, shoot: { file: 'Shoot', row: R, cols: [0, 4, 8] },
      special: { file: 'SpAttack', row: R, cols: [0, 3, 7, 12] }, attack: { file: 'Attack', row: R, cols: 'hit' }, charge: { file: 'Charge', row: R, cols: [0, 2, 4] },
    },
  },
  raikou: {
    id: '0243',
    anims: {
      walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0] }, shoot: { file: 'Shoot', row: R, cols: [0, 1, 3] },
      attack: { file: 'Attack', row: R, cols: 'hit' }, charge: { file: 'Charge', row: R, cols: [0, 2, 4] },
    },
  },
  aerodactyl: {
    id: '0142',
    anims: {
      walk: { file: 'Hover', row: R, cols: [0, 2, 4, 6, 8, 10] }, idle: { file: 'Idle', row: R, cols: [0, 2, 4, 6] },
      shoot: { file: 'Shoot', row: R, cols: [0, 2, 5] }, strike: { file: 'Strike', row: R, cols: 'hit' }, hurt: { file: 'Hurt', row: R, cols: [1] },
    },
  },
  wailord: {
    id: '0321',
    anims: { idle: { file: 'Idle', row: R, cols: [0, 3] }, walk: { file: 'Walk', row: R, cols: [0, 3, 6, 9] }, shoot: { file: 'Shoot', row: R, cols: [0, 3, 7] } },
  },
  milotic: {
    id: '0350',
    anims: { idle: { file: 'Idle', row: R, cols: [0, 2] }, walk: { file: 'Walk', row: R, cols: [0, 2, 4] }, shoot: { file: 'Shoot', row: R, cols: [0, 2, 4] }, charge: { file: 'Charge', row: R, cols: [0, 4] } },
  },
  // Scene 13: Salamence against the ancient Pokémon (Aerodactyl is shared).
  salamence: {
    id: '0373',
    floor: true,
    anims: {
      walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0, 1, 7] }, shoot: { file: 'Shoot', row: R, cols: [0, 3, 4, 8] },
      attack: { file: 'Attack', row: R, cols: [0, 1, 3, 5, 8] }, charge: { file: 'Charge', row: R, cols: [0, 3, 6] }, pose: { file: 'Pose', row: R },
      hurt: { file: 'Hurt', row: R, cols: [1] },
      // Flight: the idle frame with its wings re-drawn beating about the shoulder.
      // Flight: its own hovering wing-beat; a barrel roll; a rearing stomp; a flurry of claws.
      // Flight: Trip's outstretched glide. Hop and stomp keep their poses but
      // stand on the ground (`flat`): the scene lifts them along their arcs.
      fly: { file: 'Trip', row: R, cols: [1, 2] }, hop: { file: 'Hop', row: R, flat: true },
      roll: { file: 'Swing', row: R, cols: [0, 1, 3, 5, 7] },
      stomp: { file: 'Hop', row: R, cols: [0, 2, 4, 6, 8], flat: true },
    },
  },
  // Scene 13's final boss: Druddigon.
  druddigon: {
    id: '0621',
    floor: true,
    anims: {
      idle: { file: 'Idle', row: R, cols: [0, 3] }, walk: { file: 'Walk', row: R },
      attack: { file: 'Attack', row: R, cols: 'hit' },
      shoot: { file: 'Shoot', row: R, cols: [0, 3, 6] }, rear: { file: 'RearUp', row: R, cols: [0, 3, 6] },
      swing: { file: 'Swing', row: R, cols: [0, 2, 6] }, charge: { file: 'Charge', row: R, cols: [0, 4] },
      hurt: { file: 'Hurt', row: R, cols: [1], flat: true }, jump: { file: 'Hop', row: R, flat: true },
    },
  },
  omastar: {
    id: '0139',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R }, shoot: { file: 'Shoot', row: R, cols: [0, 2, 6] }, shell: { file: 'Withdraw', row: R, cols: [0, 4, 9] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  kabutops: {
    id: '0141',
    anims: { walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6] }, idle: { file: 'Idle', row: R }, slash: { file: 'MultiStrike', row: R, cols: 'hit' }, shoot: { file: 'Shoot', row: R, cols: [0, 3, 7] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  armaldo: {
    id: '0348',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0] }, slash: { file: 'Scratch', row: R, cols: 'hit' }, shoot: { file: 'Shoot', row: R, cols: [0, 1, 3] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  cradily: {
    id: '0346',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0, 1] }, special: { file: 'SpAttack', row: R, cols: [0, 2, 4, 6] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  tyrantrum: {
    id: '0697',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0] }, attack: { file: 'Attack', row: R, cols: 'hit' }, shoot: { file: 'Shoot', row: R, cols: [0, 1, 3] } },
  },
  // Scene 14: Arceus (Icicle Plate) calms a fight among ice Pokémon.
  arceus: {
    id: '0493/0011',
    dir: 'arceus-ice',
    anims: { idle: { file: 'Idle', row: R, cols: [0, 3] }, walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6] }, charge: { file: 'Charge', row: R, cols: [0, 3, 6, 9] }, special: { file: 'SpAttack', row: R, cols: [0, 3, 6, 9] }, pose: { file: 'Pose', row: R, cols: [0, 2, 4] } },
  },
  alolaNinetales: {
    id: '0038/0001',
    dir: 'ninetales-alola',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0, 4, 8] }, shoot: { file: 'Shoot', row: R, cols: [0, 4, 8, 11] }, rear: { file: 'RearUp', row: R, cols: [0, 4, 8] }, attack: { file: 'Attack', row: R, cols: 'hit' }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  abomasnow: {
    id: '0460',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0, 3] }, attack: { file: 'Attack', row: R, cols: 'hit' }, strike: { file: 'Strike', row: R, cols: 'hit' }, shoot: { file: 'Shoot', row: R, cols: [0, 4, 8] }, rear: { file: 'RearUp', row: R, cols: [0, 4, 8] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  glaceon: {
    id: '0471',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0, 2] }, shoot: { file: 'Shoot', row: R, cols: [0, 2, 5] }, attack: { file: 'Attack', row: R, cols: 'hit' }, hurt: { file: 'Hurt', row: R, cols: [1] }, pose: { file: 'Pose', row: R } },
  },
  mamoswine: {
    id: '0473',
    anims: { walk: { file: 'Walk', row: R }, idle: { file: 'Idle', row: R, cols: [0, 2] }, attack: { file: 'Attack', row: R, cols: 'hit' }, shoot: { file: 'Shoot', row: R, cols: [0, 2, 5] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  froslass: {
    id: '0478',
    anims: { walk: { file: 'Walk', row: R, cols: [0, 2, 4, 6] }, idle: { file: 'Idle', row: R, cols: [0, 3, 6, 9] }, shoot: { file: 'Shoot', row: R, cols: [0, 2, 4, 6] }, twirl: { file: 'Twirl', row: R, cols: [0, 4, 8, 12] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  // Scene 15: Lugia calms the three legendary birds.
  lugia: {
    id: '0249',
    anims: { walk: { file: 'Hover', row: R, cols: [0, 3, 6, 9] }, idle: { file: 'Idle', row: R, cols: [0] }, shoot: { file: 'Shoot', row: R, cols: [0, 1, 4] } },
  },
  articuno: {
    id: '0144',
    anims: { walk: { file: 'Walk', row: R }, shoot: { file: 'Shoot', row: R, cols: [0, 12, 14] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  zapdos: {
    id: '0145',
    anims: { walk: { file: 'Walk', row: R }, shoot: { file: 'Shoot', row: R, cols: [0, 3, 6] }, charge: { file: 'Charge', row: R, cols: [0, 4, 8] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
  moltres: {
    id: '0146',
    anims: { walk: { file: 'Hover', row: R, cols: [0, 2, 4, 6, 8] }, shoot: { file: 'Shoot', row: R, cols: [0, 6, 10] }, hurt: { file: 'Hurt', row: R, cols: [1] } },
  },
}

function grassFighter() {
  return {
    walk: { file: 'Walk', row: R },
    idle: { file: 'Idle', row: R, cols: [0, 1] },
    shoot: { file: 'Shoot', row: R, cols: [0, 2, 4] },
    attack: { file: 'Attack', row: R, cols: 'hit' },
    charge: { file: 'Charge', row: R, cols: [0, 1] },
  }
}

function swimmer(extra = {}) {
  return {
    walk: { file: 'Walk', row: R },
    idle: { file: 'Idle', row: R, cols: [0, 2, 4, 6] },
    hurt: { file: 'Hurt', row: R, cols: [1] },
    ...extra,
  }
}

function fighter({ shoot = 'Shoot' } = {}) {
  return {
    walk: { file: 'Walk', row: R },
    idle: { file: 'Idle', row: R, cols: [0, 1] },
    shoot: { file: shoot, row: R, cols: [0, 2, 4] },
  }
}

// AnimData.xml: each animation's frame size, durations and marked frames, with
// CopyOf resolved to the sheet it points at.
const animData = dir => {
  const xml = readFileSync(new URL(`assets/${dir}/AnimData.xml`, root), 'utf8')
  const anims = {}
  for (const [, body] of xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)) {
    const tag = t => body.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1]
    anims[tag('Name')] = {
      copyOf: tag('CopyOf'),
      fw: +tag('FrameWidth'),
      fh: +tag('FrameHeight'),
      rush: tag('RushFrame') === undefined ? undefined : +tag('RushFrame'),
      hit: tag('HitFrame') === undefined ? undefined : +tag('HitFrame'),
      ret: tag('ReturnFrame') === undefined ? undefined : +tag('ReturnFrame'),
      durations: [...body.matchAll(/<Duration>(\d+)<\/Duration>/g)].map(m => +m[1]),
    }
  }
  const get = name => (anims[name].copyOf ? { ...get(anims[name].copyOf), file: anims[name].copyOf } : { ...anims[name], file: name })
  return get
}

const hex = p => '#' + [p[0], p[1], p[2]].map(n => n.toString(16).padStart(2, '0')).join('')

const out = {}
for (const [mon, { id, dir = mon, anims: spec, floor = false }] of Object.entries(MONS)) {
  const data = animData(dir)
  const images = {}
  const sheet = file => (images[file] ??= decode(readFileSync(new URL(`assets/${dir}/${file}-Anim.png`, root))))

  // Resolve each animation: its sheet, frame size, columns and per-frame ticks.
  const anims = {}
  for (const [name, a] of Object.entries(spec)) {
    const d = data(a.file)
    const n = d.durations.length
    let cols = a.cols
    if (cols === 'hit') cols = [...new Set([0, d.rush, d.hit, d.ret].filter(c => c !== undefined))].sort((x, y) => x - y)
    cols ??= Array.from({ length: n }, (_, i) => i)
    if (a.flap) cols = a.flap.scales.map(() => cols[0])
    // A subset keeps the whole animation's length: each kept frame lasts until the next.
    const ticks = a.flap
      ? [4, 3, 4, 3]
      : cols.map((c, i) => {
          const end = i + 1 < cols.length ? cols[i + 1] : n
          let t = 0
          for (let k = c; k < Math.max(end, c + 1); k++) t += d.durations[k % n]
          return t
        })
    anims[name] = { ...a, file: d.file, fw: a.fw ?? d.fw, fh: a.fh ?? d.fh, dy: a.dy ?? 0, cols, ticks }
  }

  // Pixels of one frame in anchored coordinates (origin at the frame's centre);
  // for a flap animation, frame `i` of it with the wing at `scales[i]`.
  // With `floor`, no frame hangs below the feet the first animation stands on
  // (a tail swept low, a stagger): it is lifted to stand on them instead, so the
  // sprite's box ends at its feet and it never looks to float.
  let floorY = Infinity
  const pixels = (a, col, i = 0) => {
    const p = rawPixels(a, col, i)
    if (!floor && !a.flat) return p
    const b = Math.max(...p.map(([, y]) => y))
    return b > floorY || (a.flat && floorY < Infinity) ? p.map(([x, y, c]) => [x, y - (b - floorY), c]) : p
  }
  const rawPixels = (a, col, i = 0) => {
    const img = sheet(a.file)
    const at = (x, y) => {
      if (x < 0 || y < 0 || x >= a.fw || y >= a.fh) return null
      const p = img.px(col * a.fw + x, a.row * a.fh + y)
      return p[3] > 0 ? hex(p) : null
    }
    const grid = new Map()
    const scale = a.flap?.scales[i] ?? 1
    const { wing, pivot } = a.flap ?? {}
    const isWing = (x, y) => wing && x >= wing.x0 && x <= wing.x1 && y <= wing.y1
    for (let y = 0; y < a.fh; y++)
      for (let x = 0; x < a.fw; x++) {
        const c = at(x, y)
        if (c && (scale === 1 || !isWing(x, y))) grid.set(`${x},${y}`, c)
      }
    if (wing && scale !== 1) {
      for (let y = 0; y < a.fh; y++) {
        const from = Math.round(pivot - (pivot - y) / scale)
        if (from < 0 || from > wing.y1 || (scale > 0 && y > pivot)) continue
        for (let x = wing.x0; x <= wing.x1; x++) {
          const c = isWing(x, from) ? at(x, from) : null
          if (c) grid.set(`${x},${y}`, c)
        }
      }
    }
    // A wing redrawn smaller can leave a speck of its tip floating clear of
    // the body: drop any patch of fewer than 8 pixels.
    if (wing && scale !== 1) {
      const seen = new Set()
      for (const start of [...grid.keys()]) {
        if (seen.has(start)) continue
        const patch = [start]
        seen.add(start)
        for (let i = 0; i < patch.length; i++) {
          const [x, y] = patch[i].split(',').map(Number)
          for (const dx of [-1, 0, 1])
            for (const dy of [-1, 0, 1]) {
              const k = `${x + dx},${y + dy}`
              if (grid.has(k) && !seen.has(k)) (seen.add(k), patch.push(k))
            }
        }
        if (patch.length < 8) for (const k of patch) grid.delete(k)
      }
    }
    return [...grid].map(([k, c]) => {
      const [x, y] = k.split(',').map(Number)
      return [x - a.fw / 2, y - a.fh / 2 + a.dy, c]
    })
  }

  // Sheets drawn off the anchor: stand them on the first animation's ground.
  const bottom = (a, col, i) => Math.max(...pixels(a, col, i).map(([, y]) => y))
  const firstA = Object.values(anims)[0]
  const ground = bottom(firstA, firstA.cols[0], 0)
  for (const a of Object.values(anims)) if (a.ground) a.dy += ground - bottom(a, a.cols[0], 0)
  floorY = ground

  // One crop over every frame, symmetric about the anchor so a flip keeps it in place.
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9
  for (const a of Object.values(anims))
    for (const [i, col] of a.cols.entries())
      for (const [x, y] of pixels(a, col, i)) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x)
        minY = Math.min(minY, y); maxY = Math.max(maxY, y)
      }
  const half = Math.max(-minX, maxX + 1)
  minX = -half

  // One stroked path per colour, one 1px line per horizontal run of that colour.
  const draw = list => {
    const grid = new Map(list.map(([x, y, c]) => [`${x - minX},${y - minY}`, c]))
    const byColor = new Map()
    for (let y = 0; y <= maxY - minY; y++) {
      let x = 0
      while (x < 2 * half) {
        const color = grid.get(`${x},${y}`)
        if (!color) { x++; continue }
        let end = x + 1
        while (grid.get(`${end},${y}`) === color) end++
        const d = byColor.get(color) ?? []
        d.push(`M${x} ${y}.5h${end - x}`)
        byColor.set(color, d)
        x = end
      }
    }
    return [...byColor].map(([c, d]) => `<path stroke="${c}" d="${d.join('')}"/>`).join('')
  }

  const art = []
  const anim = {}
  const ticks = {}
  for (const [name, a] of Object.entries(anims)) {
    anim[name] = a.cols.map((col, i) => {
      const svg = draw(pixels(a, col, i))
      const at = art.indexOf(svg)
      if (at >= 0) return at
      art.push(svg)
      return art.length - 1
    })
    ticks[name] = a.ticks
  }

  // Half the body's width on its first standing frame, from the anchor: how
  // close two sprites can stand before they overlap.
  const first = Object.values(anims)[0]
  let body = 0
  let top = 1e9
  for (const [x, y] of pixels(first, first.cols[0])) {
    body = Math.max(body, Math.abs(x + 0.5))
    top = Math.min(top, y - minY)
  }
  // `top`: empty rows above the head on that frame, so a prop can sit on it.
  const entry = { w: 2 * half, h: maxY - minY + 1, body: Math.ceil(body), top, anim, ticks, art }
  // Charizard's mouth on the flight pose: the rightmost pixel of its upper half.
  if (anims.flap) {
    let mouth = [0, 0]
    for (const [x, y] of pixels(anims.flap, anims.flap.cols[0]))
      if (y - minY < (maxY - minY) / 2 && x > mouth[0]) mouth = [x, y]
    entry.mouth = { x: mouth[0] - minX, y: mouth[1] - minY }
  }
  // The mouth on each frame of a breath or beam: the frontmost pixel of the
  // frame's upper half (the snout), so a jet can start right at it.
  const mouths = {}
  for (const name of ['shoot', 'charge', 'special', 'rear']) {
    const a = anims[name]
    if (!a) continue
    for (const [i, col] of a.cols.entries()) {
      const px = pixels(a, col, i)
      const top = Math.min(...px.map(([, y]) => y))
      const bot = Math.max(...px.map(([, y]) => y))
      const upper = px.filter(([, y]) => y <= top + (bot - top) * 0.55)
      const fx = Math.max(...upper.map(([x]) => x))
      const tip = upper.filter(([x]) => x >= fx - 1).map(([, y]) => y)
      mouths[anim[name][i]] = [fx - minX, Math.round(tip.reduce((s, y) => s + y, 0) / tip.length) - minY]
    }
  }
  if (Object.keys(mouths).length) entry.mouths = mouths
  out[mon] = entry
  console.log(mon.padEnd(11), `w${entry.w} h${entry.h} body${entry.body} frames ${art.length} bytes ${art.join('').length}`)
}

// Claude Code reads a module only up to 1 MiB, so the data is split into
// parts of whole Pokémon, each well under that, and sprites.ts joins them.
const LIMIT = 700_000
const parts = [[]]
let size = 0
for (const [mon, entry] of Object.entries(out)) {
  const n = JSON.stringify(entry).length
  if (size + n > LIMIT && parts[parts.length - 1].length) {
    parts.push([])
    size = 0
  }
  parts[parts.length - 1].push(mon)
  size += n
}
const HEAD = `// Generated by tools/build-sprites.mjs from assets/<mon>/*-Anim.png
// (PMD SpriteCollab; see each assets/<mon>/credits.txt). Do not edit by hand.
`
for (const f of readdirSync(new URL('hooks/', root))) if (/^sprites-\d+\.ts$/.test(f)) unlinkSync(new URL(`hooks/${f}`, root))
parts.forEach((mons, i) => {
  const part = Object.fromEntries(mons.map(m => [m, out[m]]))
  writeFileSync(new URL(`hooks/sprites-${i + 1}.ts`, root), `${HEAD}export const PART = ${JSON.stringify(part)} as const\n`)
})
writeFileSync(
  new URL('hooks/sprites.ts', root),
  HEAD +
    parts.map((_, i) => `import { PART as P${i + 1} } from './sprites-${i + 1}'\n`).join('') +
    `\nexport const SPRITES = { ${parts.map((_, i) => `...P${i + 1}`).join(', ')} } as const\n`,
)
