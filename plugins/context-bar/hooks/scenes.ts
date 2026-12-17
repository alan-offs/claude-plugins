// The scenes that play between Raichu's chases. Each bakes one episode for a
// strip `W` px wide: its cast walks in from the edges, does its thing and
// leaves (or vanishes), so the stage is empty again when it ends.
import { SP, STAGE_H, TICK, anim, duration, pix, silhouette, type Actor, type Anim, type Episode, type Face, type Skin } from './actor'
import {
  CRACK, PETAL, PUFF_OUT, SHARD, bigText, bunting, cloud, confetti, fireball, flower, glow, grass, hills, outlined, puff, rect, rock,
  scaled, seq, sky, sun, veil,
} from './fx'
import { A, BANG, CROWN, FINISH, FLICKER, HEART, PULSE, STARS, Stage, TWINKLE, clamp, cxAt, debris, goC, leave, loop, still, type Mon } from './kit'
import { fireFight } from './fire'
import { ancientBattle } from './ancient'
import { tagTeam } from './beasts'
import { electricBrawl } from './electric'
import { grassFight } from './grass'
import { iceFight } from './arceus'
import { snorlaxLift } from './lift'
import { birdsCalmed } from './lugia'
import { psychic } from './psychic'
import { seaScene } from './water'

// ---- Scene 1: Machamp vs Hitmonchan, a Muay Thai bout ----------------------
// Each walks up to the ring, springs over the ropes into its own corner, and performs the wai kru
// ram muay: three bows to the crowd, then the slow ritual dance. A bow across
// the ring, the bell, a touch of gloves, and the bout: footwork, jab-cross
// combinations, spinning hooks, kicks and uppercuts, rushes, blocks, slips and
// counters, off the ropes, a knockdown and a count, over two rounds. The
// winner celebrates under a crown; they touch gloves, bow, and leave.

type Move = 'punch' | 'hook' | 'big' | 'rush'
type Fate = 'hit' | 'block' | 'slip'
// The frame of each move that lands, per fighter.
const STRIKE: Record<string, Record<Move, number>> = {
  machamp: { punch: 2, hook: 4, big: 2, rush: 2 },
  hitmonchan: { punch: 2, hook: 3, big: 2, rush: 3 },
}
// How far past the two bodies each move reaches, how far a clean one drives
// the other back, and how high on the body it lands (a share of its height).
const REACH: Record<Move, number> = { punch: 9, hook: 5, big: 12, rush: 9 }
const PUSH: Record<Move, number> = { punch: 6, hook: 11, big: 20, rush: 14 }
const HIGH: Record<Move, number> = { punch: 0.62, hook: 0.6, big: 0.7, rush: 0.5 }

// The first `n` frames of an animation, or those from `from` on.
const part = (a: Anim, from: number, to = a.seq.length): Anim => ({ seq: a.seq.slice(from, to), ticks: a.ticks.slice(from, to) })
const lead = (a: Anim, i: number) => a.ticks.slice(0, i).reduce((s, t) => s + t, 0) * TICK

const BELL: Skin = (() => {
  const pal = { Y: '#ffd23f', w: '#fff6c2', k: '#7a5200', y: '#fff6c2' }
  const body = ['....kYk....', '...kYYYk...', '...kYYYk...', '..kYYwYYk..', '..kYYYYYk..', '.kYYYYYYYk.', '.kkkkkkkkk.', '.....Y.....']
  return {
    w: 11,
    h: 9,
    art: [
      pix(['.....k.....', ...body], pal),
      pix(['y....k....y', ...body.map((r, i) => (i === 1 || i === 4 ? `y${r.slice(1, -1)}y` : r))], pal),
    ],
  }
})()

// The referee's count, drawn at twice the pixel size so it reads from afar.
const digit = (rows: string[]): Skin => {
  const d = outlined(rows, '#ffffff', '#202020')
  return { w: d.w * 2, h: d.h * 2, art: [`<g transform="scale(2)">${d.art[0]}</g>`] }
}
const COUNT = [
  digit(['.X.', 'XX.', '.X.', '.X.', 'XXX']),
  digit(['XX.', '..X', '.X.', 'X..', 'XXX']),
  digit(['XX.', '..X', '.X.', '..X', 'XX.']),
]

// The ring: a red corner post and a blue one, three ropes between them.
const ROPES = (w: number): Skin => {
  const top = STAGE_H - 26
  const ropes = [2, 9, 16].map(y => `<path d="M3 ${top + y}.5H${w - 3}" stroke="#e8e8e8" stroke-opacity=".45"/>`).join('')
  return {
    w,
    h: STAGE_H,
    art: [
      ropes +
        `<rect y="${top}" width="3" height="26" fill="#d23b3b"/><rect x="${w - 3}" y="${top}" width="3" height="26" fill="#3b6fd2"/>` +
        `<rect y="${top}" width="3" height="2" fill="#ffffff"/><rect x="${w - 3}" y="${top}" width="3" height="2" fill="#ffffff"/>`,
    ],
  }
}

const boxing = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  // A small ring in the middle of the strip, so the bout stays close.
  const ringW = clamp(W * 0.5, Math.min(210, W - 30), 330)
  const x0 = W / 2 - ringW / 2
  const x1 = x0 + ringW
  const mid = W / 2
  const ring = st.add(ROPES(ringW), x0, 0)
  ring.showAt(0, 0)

  const [lName, rName] = rand() < 0.5 ? ['machamp', 'hitmonchan'] : ['hitmonchan', 'machamp']
  const L = st.mon(lName, -1)
  const R = st.mon(rName, 1)
  const both = [L, R]
  const other = (m: Mon) => (m === L ? R : L)
  // L always stays left of R, so each faces the other this way.
  const toward = (m: Mon): Face => (m === L ? 1 : -1)
  const guard = (m: Mon) => A(m, 'guard')
  const walk = (m: Mon) => A(m, 'walk')
  const bodies = L.body + R.body
  const pick = <T,>(...xs: T[]) => xs[Math.floor(rand() * xs.length)]!

  // Both stand in guard until whoever is furthest along; the time they meet at.
  const settle = () => {
    const t = Math.max(L.at, R.at)
    for (const m of both) if (m.at < t) m.hold(guard(m), t - m.at)
    return t
  }
  // Room behind `m` before the ropes.
  const room = (m: Mon) => (m === L ? m.cx - m.body - (x0 + 8) : x1 - 8 - (m.cx + m.body))
  // Both take up a fighting stance `gap` apart, centred on `c`, facing each other.
  const square = (gap: number, c = (L.cx + R.cx) / 2, speed = 45) => {
    const cc = clamp(c, x0 + 20 + gap / 2, x1 - 20 - gap / 2)
    goC(L, cc - gap / 2, speed, walk(L), 1, 0, 1)
    goC(R, cc + gap / 2, speed, walk(R), 1, 0, -1)
    return settle()
  }
  const bell = (at: number, rings = 3) => {
    const b = st.add(BELL, mid - BELL.w / 2, STAGE_H - BELL.h)
    b.waitUntil(at)
    b.hold({ seq: [0, 1], ticks: [5] }, 0.2 * rings)
    b.hide()
    return b.at
  }
  const touchGloves = () => {
    square(bodies + 6, mid, 40)
    for (const m of both) {
      m.once(part(A(m, 'punch'), 0, 2), 0.7)
      m.hold(guard(m), 0.3)
    }
    settle()
  }

  // A jump along an arc to centre `cx`, peaking `h` px up, over `secs`.
  const leap = (m: Mon, cx: number, h: number, secs: number, a: Anim) => {
    const from = m.cx
    m.turnTo(cx > from ? 1 : -1)
    for (const f of [0.2, 0.4, 0.6, 0.8, 1]) m.glide(from + (cx - from) * f - m.w / 2, Math.round(4 * h * f * (1 - f)), secs / 5, a)
  }
  const landing = (m: Mon, at: number) => {
    for (const d of [-1, 1]) {
      const p = st.add(DUST, m.cx + d * (m.body + 2) - DUST.w / 2, 0)
      p.waitUntil(at)
      p.glide(p.x + d * 5, 3, 0.45, PUFF_OUT)
      p.hide()
    }
  }

  // ---- Up to the ring, a crouch, and a spring over the ropes into each corner.
  const cornerL = x0 + 30
  const cornerR = x1 - 30
  R.waitUntil(st.between(0.2, 0.9))
  for (const m of both) {
    const f = toward(m)
    const post = m === L ? x0 : x1
    goC(m, post - f * (m.body + 7), 46, walk(m))
    m.hold(guard(m), st.between(0.2, 0.5))
    m.hold(A(m, 'bow'), 0.3)
    leap(m, m === L ? cornerL : cornerR, 15, 0.6, guard(m))
    landing(m, m.at)
    m.hold(A(m, 'bow'), 0.2)
    m.hop(A(m, 'flex'), 3, 0.3)
    m.hold(A(m, 'flex'), 0.6)
  }
  R.turnTo(-1)
  settle()

  // ---- Wai kru: kneel to the crowd and bow, three times...
  for (const m of both) {
    m.hold(A(m, 'front'), 0.6)
    for (let i = 0; i < 3; i++) {
      m.hold(A(m, 'bow'), 0.55)
      m.hold(A(m, 'front'), 0.35)
    }
  }
  // ...then the ram muay, each its own slow dance in its own corner: high
  // steps out and back, a slow turn, arms raised, a bounce.
  for (const m of both) {
    const home = m.cx
    const f = toward(m)
    m.hold(A(m, 'flex'), st.between(0.6, 1))
    goC(m, home + f * 18, 16, walk(m), 0.5)
    m.hold(guard(m), 0.5)
    m.hold(A(m, 'spin'), 1.3, 0.6)
    goC(m, home - f * 8, 16, walk(m), 0.5)
    m.hold(A(m, 'flex'), 0.6)
    m.turnTo(f)
    m.hop(guard(m), 3, 0.35)
    m.hop(guard(m), 3, 0.35)
    goC(m, home, 20, walk(m), 0.6, 0, f)
    m.hold(guard(m), st.between(0.2, 0.6))
  }
  // A bow to each other across the ring, and the bell.
  settle()
  for (const m of both) {
    m.hold(A(m, 'bow'), 0.7)
    m.turnTo(toward(m))
    m.hold(guard(m), 0.4)
  }
  bell(settle() + 0.1)
  touchGloves()
  square(bodies + 26, mid)

  // ---- The bout.
  const score = new Map<Mon, number>([[L, 0], [R, 0]])
  let downs = 0

  // A few light bounces on the toes, now and then a half-step in or out.
  const footwork = (secs: number) => {
    const t0 = settle()
    for (const m of both) {
      while (m.at < t0 + secs) {
        if (rand() < 0.3) {
          const o = other(m)
          const want = m.cx + toward(m) * st.between(-7, 7)
          const lo = m === L ? x0 + 10 + m.body : o.cx + bodies + 20
          const hi = m === L ? o.cx - bodies - 20 : x1 - 10 - m.body
          const to = clamp(want, lo, Math.max(lo, hi))
          if (Math.abs(to - m.cx) >= 1) {
            goC(m, to, 40, walk(m), 1.2, 0, toward(m))
            continue
          }
        }
        m.hop(guard(m), 2, 0.3)
      }
    }
    settle()
  }

  // One blow from S at X, taken as `fate` says; resolves to when it lands.
  const strike = (S: Mon, X: Mon, move: Move, fate: Fate, speed = 1) => {
    settle()
    const dir = toward(S)
    const a = A(S, move)
    const k = STRIKE[S.mon]![move]
    const range = bodies + REACH[move]
    let hitAt: number
    if (move === 'rush') {
      // From a stride back, a dash that arrives just as the blow lands.
      if (Math.abs(X.cx - S.cx) < range + 30) goC(S, X.cx - dir * (range + 34), 90, walk(S), 1.5, 0, dir)
      X.hold(guard(X), S.at - X.at)
      const t = lead(a, k)
      goC(S, X.cx - dir * range, Math.abs(X.cx - dir * range - S.cx) / t, part(a, 0, k), 1, 0, dir)
      hitAt = S.at
      S.once(part(a, k))
    } else {
      if (Math.abs(Math.abs(X.cx - S.cx) - range) > 3) goC(S, X.cx - dir * range, 70, walk(S), 1.5, 0, dir)
      hitAt = S.at + lead(a, k) / speed
      S.once(a, speed)
    }
    const contact = X.cx - dir * X.body
    const big = move === 'big' || move === 'hook'
    if (fate === 'slip') {
      // Leans away just in time; it whistles past.
      X.hold(guard(X), Math.max(0, hitAt - 0.14 - X.at))
      X.moveTo(X.x + dir * Math.min(16, Math.max(0, room(X))), 130, guard(X), 1, 0, X.face)
      X.hold(guard(X), 0.2)
    } else if (fate === 'block') {
      X.hold(guard(X), Math.max(0, hitAt - X.at))
      st.spark(contact, X.head * HIGH[move], hitAt)
      X.moveTo(X.x + dir * Math.min(big ? 6 : 3, Math.max(0, room(X))), 50, guard(X), 1, 0, X.face)
      X.hold(guard(X), 0.2)
    } else {
      X.hold(guard(X), Math.max(0, hitAt - X.at))
      st.spark(contact, X.head * HIGH[move], hitAt, big || move === 'rush')
      score.set(S, score.get(S)! + 1)
      X.hold(A(X, 'hurt'), big ? 0.25 : 0.12)
      const push = Math.min(PUSH[move], Math.max(0, room(X)))
      if (move === 'big') X.hop(A(X, 'hurt'), 5, 0.35, X.x + dir * push)
      else X.moveTo(X.x + dir * push, 90, A(X, 'hurt'), 1, 0, X.face)
      X.hold(guard(X), 0.15)
      // And the attacker presses after it.
      if (push > 4) S.moveTo(S.x + dir * push * 0.6, 60, walk(S), 1.2, 0, S.face)
    }
    return hitAt
  }

  // Down on one knee, stars over its head, the count; up at three.
  const knockdown = (S: Mon, X: Mon) => {
    downs++
    const dir = toward(S)
    X.hop(A(X, 'hurt'), 6, 0.4, X.x + dir * Math.min(14, Math.max(0, room(X))))
    const down = X.at
    X.hold(A(X, 'bow'), 3.1)
    st.pop(STARS, X, down + 0.1, 2.9, TWINKLE)
    COUNT.forEach((c, i) => {
      const p = st.add(c, mid - c.w / 2, STAGE_H - c.h - 1)
      p.waitUntil(down + 0.5 + i * 0.85)
      p.hold(still, 0.6)
      p.hide()
    })
    // The other backs off and plays to the crowd.
    S.hold(guard(S), Math.max(0, down - S.at))
    goC(S, S.cx - dir * Math.min(20, Math.max(0, room(S))), 40, walk(S), 1, 0, dir)
    S.hold(A(S, 'flex'), 1.4)
    // Up it gets, shaking it off.
    X.hop(guard(X), 4, 0.35)
    X.turnTo(X.face === 1 ? -1 : 1)
    X.hold(A(X, 'idle'), 0.25)
    X.turnTo(toward(X))
    X.hop(guard(X), 2, 0.3)
    S.hold(A(S, 'front'), Math.max(0, X.at - S.at))
    S.turnTo(dir)
    settle()
  }

  const exchange = (S: Mon, round: number, finale: boolean) => {
    const X = other(S)
    // Off the ropes: back to the middle before anything else.
    if (room(L) < 16 || room(R) < 16) square(Math.max(bodies + 22, R.cx - L.cx), mid)
    // No knockdown yet by the last exchange: this one is it.
    const r = finale && downs === 0 ? 0.7 : rand()
    if (r < 0.38) {
      // Jab, jab, cross: quick ones first, the last with weight behind it.
      const n = 2 + Math.floor(rand() * 2)
      for (let i = 0; i < n; i++) {
        const last = i === n - 1
        const fate = last ? pick<Fate>('hit', 'hit', 'slip', 'block') : pick<Fate>('block', 'hit', 'block')
        strike(S, X, 'punch', fate, last ? 1 : 1.5)
        if (fate === 'slip') break
      }
    } else if (r < 0.58) {
      strike(S, X, 'hook', pick<Fate>('hit', 'block', 'slip'))
    } else if (r < 0.8) {
      const fate = finale && downs === 0 ? 'hit' : pick<Fate>('hit', 'hit', 'block', 'slip')
      strike(S, X, 'big', fate)
      if (fate === 'hit' && downs === 0 && (finale || rand() < (round === 1 ? 0.6 : 0.25))) knockdown(S, X)
    } else {
      strike(S, X, 'rush', pick<Fate>('hit', 'block', 'slip'))
    }
    // Now and then the one defending fires straight back.
    if (rand() < 0.35) strike(X, S, 'punch', pick<Fate>('hit', 'block'), 1.3)
  }

  for (let round = 0; round < 2; round++) {
    if (round === 1) {
      // Between rounds: the bell, back to the corners for a breather, the bell again.
      bell(settle() + 0.2, 4)
      goC(L, cornerL, 44, walk(L))
      goC(R, cornerR, 44, walk(R))
      for (const m of both) {
        m.hold(A(m, 'front'), 1.6)
        m.turnTo(toward(m))
        m.hop(guard(m), 2, 0.3)
      }
      bell(settle() + 0.1)
      square(bodies + 24, mid, 46)
    }
    const n = 6 + Math.floor(rand() * 2)
    for (let i = 0; i < n; i++) {
      footwork(st.between(0.5, 1.1))
      exchange(rand() < 0.5 ? L : R, round, round === 1 && i === n - 1)
    }
  }

  // ---- The final bell. The winner celebrates; the other bows to it.
  bell(settle() + 0.3, 5)
  const ls = score.get(L)!
  const rs = score.get(R)!
  const champ = ls > rs ? L : rs > ls ? R : rand() < 0.5 ? L : R
  const loser = other(champ)
  square(bodies + 40, (L.cx + R.cx) / 2, 40)
  for (const m of both) m.hold(guard(m), 0.5)
  champ.hop(A(champ, 'flex'), 5)
  champ.hop(A(champ, 'flex'), 5)
  const cheer = champ.at
  champ.hold(A(champ, 'flex'), 1.2)
  champ.hold(A(champ, 'spin'), 0.8, 1.3)
  champ.hold(A(champ, 'flex'), 0.8)
  st.pop(CROWN, champ, cheer, champ.at - cheer, still)
  loser.hold(guard(loser), 0.6)
  loser.hold(A(loser, 'bow'), 1.2)
  loser.hold(guard(loser), Math.max(0, champ.at - loser.at))

  // Respect: gloves touched, a bow to each other, and home.
  settle()
  touchGloves()
  for (const m of both) {
    m.hold(A(m, 'bow'), 0.8)
    m.hold(A(m, 'front'), 0.3)
  }
  // Back over the ropes, and home.
  for (const m of both) {
    const f = toward(m)
    goC(m, m === L ? x0 + m.body + 8 : x1 - m.body - 8, 46, walk(m))
    m.hold(A(m, 'bow'), 0.25)
    leap(m, m === L ? x0 - m.body - 14 : x1 + m.body + 14, 12, 0.5, guard(m))
    landing(m, m.at)
    m.hold(A(m, 'bow'), 0.15)
    leave(m, W, (-f) as Face, 52, walk(m))
  }
  ring.waitUntil(Math.max(L.at, R.at) - 0.6)
  ring.hide()
  return st.done()
}

// ---- Scenery shared by the next three scenes -------------------------------

// A backdrop piece that fades in (frames 0-3) from `from`, holds, and fades out by `to`.
const backdrop = (a: Actor, from: number, to: number) => {
  a.waitUntil(from)
  a.once(seq([0, 1, 2, 3], 12))
  a.hold(seq([3], 60), Math.max(0, to - 0.6 - a.at))
  a.once(seq([2, 1, 0], 8))
  a.hide()
}
const SUN = sun(15)
const FLOWER_COLORS = ['#ff7eb3', '#ffd23f', '#c58bff', '#ff8a5c', '#ffffff']
const FLOWERS = FLOWER_COLORS.map(flower)
const DUST = puff(4, '#c8b48a', 7)
const BIG_DUST = puff(7, '#b9a37a', 9)
const BOULDER = scaled(rock(17), 2)
const PEBBLE = rock(23)
const FLAME_TRAIL = fireball(1.5, 4, 5, 3)
const CONFETTI = ['#ff5c8a', '#ffd23f', '#4da6ff', '#7ee07e', '#c58bff'].map(confetti)
const COUNTDOWN = [
  bigText(['XX.', '..X', '.X.', '..X', 'XX.']),
  bigText(['XX.', '..X', '.X.', 'X..', 'XXX']),
  bigText(['.X.', 'XX.', '.X.', '.X.', 'XXX']),
  bigText(['XXX.XXX.X', 'X...X.X.X', 'X.X.X.X.X', 'X.X.X.X..', 'XXX.XXX.X'], '#ffd23f', '#5a3a00'),
]
// A trail of dust puffs behind `m` from `from` to `to`, every `every` s.
const dustTrail = (st: Stage, m: Mon, from: number, to: number, every = 0.12, behind = 0.4, alt = m.alt) => {
  for (let t = from; t < to; t += every) {
    const x = cxAt(m, t) - m.face * m.w * behind
    if (x < -8 || x > st.W + 8) continue
    const p = st.add(DUST, x - DUST.w / 2, alt)
    p.waitUntil(t)
    p.glide(p.x - m.face * 4, alt + 3, 0.45, PUFF_OUT)
    p.hide()
  }
}

// ---- Scene 2: Nidoking and Nidoqueen fall in love ------------------------
// At sunset, on a lawn: they meet, hearts, shyly closer; flowers bloom all
// around and petals drift down as they twirl; off together into the dusk.
const love = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const mid = W / 2 + st.between(-0.1, 0.1) * W
  // The scene: a pink-gold sky, the sun low behind where they'll meet, clouds, grass.
  const skyA = st.add(sky(W, '#ff8fb3', '#ffcf8a', 0.22), 0)
  const sunA = st.add(SUN, mid - SUN.w / 2, 0)
  const clouds = [0.15, 0.55, 0.85].map(f => st.add(cloud(Math.round(st.between(24, 38)), '#ffffff', 0.4), W * f, st.between(STAGE_H - 17, STAGE_H - 12)))
  const lawn = st.add(grass(W, Math.floor(rand() * 1e6)), 0, 0)
  const blooms = Array.from({ length: 12 }, (_, i) => st.add(FLOWERS[i % FLOWERS.length]!, mid + st.between(-90, 90), 0))

  const K = st.mon('nidoking', -1)
  const Q = st.mon('nidoqueen', 1)
  goC(K, mid - 40, 40, A(K, 'walk'))
  goC(Q, mid + 40, 40, A(Q, 'walk'))
  const met = st.sync(K, Q)

  // They notice each other: a heart each, a happy hop or two.
  st.pop(HEART, K, met + 0.5, 1.1, PULSE, 4)
  st.pop(HEART, Q, met + 0.5, 1.1, PULSE, 4)
  for (const m of [K, Q]) {
    m.hold(A(m, 'idle'), 0.9)
    m.hop(A(m, 'idle'), 4)
    m.hop(A(m, 'idle'), 4)
    m.hold(A(m, 'idle'), 0.4)
  }
  st.sync(K, Q)
  // Shyly closer, until they touch.
  const touch = K.body + Q.body - 3
  goC(K, mid - touch / 2, 20, A(K, 'walk'))
  goC(Q, mid + touch / 2, 20, A(Q, 'walk'))
  const close = st.sync(K, Q)

  // Love: one big heart over them while they twirl, then hearts float up;
  // the flowers bloom around them and petals drift down.
  const big = st.add(HEART, mid - HEART.w / 2, Math.max(K.head, Q.head) + 3)
  big.waitUntil(close)
  big.hold({ seq: [0, 1], ticks: [24] }, 5)
  big.hide()
  for (const m of [K, Q]) {
    m.hold(A(m, 'front'), 0.8)
    m.hold(A(m, 'spin'), 1.2, 1.2)
    m.turnTo(m === K ? 1 : -1)
    m.hold(A(m, 'idle'), 3)
  }
  for (let i = 0; i < 5; i++) {
    const h = st.add(HEART, mid - HEART.w / 2 + st.between(-8, 8), 18)
    h.waitUntil(close + 2 + i * 0.45)
    h.glide(h.x + st.between(-6, 6), STAGE_H - HEART.h, 1.4, PULSE)
    h.hide()
  }
  blooms.forEach((f, i) => {
    f.waitUntil(close + 0.3 + i * 0.18)
    f.once(seq([0, 1, 2], 10))
  })
  for (let i = 0; i < 14; i++) {
    const p = st.add(PETAL, mid + st.between(-110, 110), STAGE_H - 3)
    p.waitUntil(close + 0.5 + i * 0.32)
    p.glide(p.x + st.between(-30, -8), 0, st.between(2.2, 3.2), loop(2, 12))
    p.hide()
  }

  // And off together, side by side, a heart now and then above them.
  const way: Face = rand() < 0.5 ? 1 : -1
  const t0 = st.sync(K, Q)
  const D = way === 1 ? W + 4 - Math.min(K.x, Q.x) : Math.max(K.x + K.w, Q.x + Q.w) + 4
  const speed = 34
  const pairAt = (t: number) => mid + way * speed * (t - t0)
  for (const m of [K, Q]) {
    m.moveTo(m.x + way * D, speed, A(m, 'walk'))
    m.hide()
  }
  for (let t = t0 + 1; pairAt(t) > 0 && pairAt(t) < W; t += 2.2) {
    const h = st.add(HEART, pairAt(t) - HEART.w / 2, 24)
    h.waitUntil(t)
    h.glide(pairAt(t + 1.4) - HEART.w / 2, STAGE_H - HEART.h, 1.4, PULSE)
    h.hide()
  }

  // The scenery comes and goes with them.
  const end = Math.max(K.at, Q.at)
  backdrop(skyA, 0, end)
  backdrop(sunA, 0.3, end - 0.2)
  for (const c of clouds) {
    c.waitUntil(0.2)
    c.glide(c.x - 30, c.alt, end - 0.4, still)
    c.hide()
  }
  lawn.showAt(0, 0)
  lawn.waitUntil(end)
  lawn.hide()
  for (const f of blooms) {
    f.waitUntil(end - 0.5)
    f.hide()
  }
  return st.done()
}

// ---- Scene 3: Donphan vs Golem, a rollout duel ---------------------------
// In a desert canyon among mesas and boulders: they spot each other, taunt,
// curl up and roll, dust streaming behind; the crash cracks the ground,
// throws up dust and rubble; seeing stars, they stagger home.
const rollout = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const span = clamp(W * 0.4, 160, 360)
  const mid = W / 2
  const canyon = st.add(hills(W, Math.floor(rand() * 1e6), '#a07850', '#6b4a2e', true), 0)
  const sand = st.add(grass(W, Math.floor(rand() * 1e6), '#c8a46a', '#8a6a44'), 0, 0)
  const boulders = [st.between(0.04, 0.14), st.between(0.86, 0.94)].map(f => st.add(BOULDER, W * f - BOULDER.w / 2, 0))
  const pebbles = Array.from({ length: 4 }, () => st.add(PEBBLE, rand() < 0.5 ? st.between(4, mid - span / 2 - 30) : st.between(mid + span / 2 + 30, W - 10), 0))
  const crack = st.add(CRACK, mid - CRACK.w / 2, 0)

  const [lName, rName] = rand() < 0.5 ? ['donphan', 'golem'] : ['golem', 'donphan']
  const L = st.mon(lName, -1)
  const R = st.mon(rName, 1)
  goC(L, mid - span / 2, 44, A(L, 'walk'))
  goC(R, mid + span / 2, 44, A(R, 'walk'))
  const met = st.sync(L, R)

  // They spot each other...
  for (const m of [L, R]) {
    st.pop(BANG, m, met + 0.3, 0.7, still)
    m.hold(A(m, 'idle'), 0.3)
    m.hop(A(m, 'idle'), 5)
    m.hold(A(m, 'idle'), 0.6)
  }
  // ...and taunt, in turn, stamping up dust.
  for (const [m, other] of [[L, R], [R, L], [L, R], [R, L]] as const) {
    const t = st.sync(L, R)
    m.hold(A(m, 'taunt'), st.between(0.6, 1))
    m.hop(A(m, 'taunt'), 4)
    const p = st.add(DUST, m.cx - DUST.w / 2, 0)
    p.waitUntil(m.at)
    p.glide(p.x, 3, 0.45, PUFF_OUT)
    p.hide()
    m.hop(A(m, 'taunt'), 4)
    other.hold(A(other, 'idle'), m.at - t)
  }

  // Curl up, roll at each other, dust streaming behind, and crash.
  st.sync(L, R)
  for (const m of [L, R]) m.hold({ seq: [A(m, 'ball').seq[0]!], ticks: [60] }, 0.4)
  const rollFrom = st.sync(L, R)
  const ballR = 11
  goC(L, mid - ballR, 170, A(L, 'ball'), 2.5)
  goC(R, mid + ballR, 170, A(R, 'ball'), 2.5)
  const hit = st.sync(L, R)
  for (const m of [L, R]) dustTrail(st, m, rollFrom + 0.05, hit, 0.08, 0.35)
  st.spark(mid, 10, hit, true)
  for (let i = 0; i < 3; i++) {
    const p = st.add(BIG_DUST, mid - BIG_DUST.w / 2 + (i - 1) * 12, 0)
    p.waitUntil(hit + i * 0.08)
    p.glide(p.x + (i - 1) * 8, 6, 1.1, seq([0, 1, 2, 3], 16))
    p.hide()
  }
  debris(st, SHARD, mid, 8, hit, 8, 34)
  crack.waitUntil(hit)
  crack.once(seq([0, 1, 2], 4))
  L.hop(A(L, 'ball'), 10, 0.5, L.x - 46)
  R.hop(A(R, 'ball'), 10, 0.5, R.x + 46)

  // Seeing stars: they wobble, then stagger home.
  const dizzy = st.sync(L, R)
  for (const [m, side] of [[L, -1], [R, 1]] as const) {
    const p = st.add(DUST, m.cx - DUST.w / 2, 0)
    p.waitUntil(dizzy)
    p.glide(p.x, 3, 0.45, PUFF_OUT)
    p.hide()
    m.hold(A(m, 'hurt'), 0.6)
    for (let i = 0; i < 5; i++) {
      m.turnTo(m.face === 1 ? -1 : 1)
      m.hold(A(m, 'idle'), 0.35)
    }
    const wobbleEnd = m.at
    const from = m.cx
    leave(m, W, side, 30, A(m, 'walk'), 0.8)
    // The stars follow the head the whole way.
    const stars = st.add(STARS, from - STARS.w / 2, m.head - 1)
    stars.waitUntil(dizzy)
    stars.hold(TWINKLE, wobbleEnd - dizzy)
    const to = side === 1 ? W + 4 + m.w / 2 : -m.w / 2 - 4
    stars.glide(to - STARS.w / 2, stars.alt, m.at - wobbleEnd, TWINKLE)
    stars.hide()
  }

  const end = Math.max(L.at, R.at)
  backdrop(canyon, 0, end)
  for (const a of [sand, ...boulders, ...pebbles]) {
    a.showAt(0, 0)
    a.waitUntil(end)
    a.hide()
  }
  crack.waitUntil(end)
  crack.hide()
  return st.done()
}

// ---- Scene 4: a race -------------------------------------------------------
// Race day: pennants strung over the track, a start line, a countdown, dust
// kicked up behind the runners (and Rapidash's mane trailing fire), the
// chequered flag, and confetti for the winner, crowned as it runs off.
const race = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const names = ['rapidash', 'ninetales', 'tauros']
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[names[i], names[j]] = [names[j]!, names[i]!]
  }
  const finish = W - 60
  const flags = st.add(bunting(W, '#ff5c8a', '#4da6ff'), 0, STAGE_H - 10)
  const track = st.add(grass(W, Math.floor(rand() * 1e6), '#d6c49a', '#a8946a'), 0, 0)
  const startLine = st.add({ w: 2, h: 14, art: ['<rect width="2" height="14" fill="#ffffff" fill-opacity=".8"/>'] }, 0, 0)
  const flag = st.add(FINISH, finish - FINISH.w / 2, 0)
  // Back lane first, so the nearer runners draw over it.
  const lanes = [10, 5, 0]
  const runners = names.map((n, i) => st.mon(n, -1, lanes[i]))

  // Up to the start line, and the countdown: 3, 2, 1, GO!
  runners.forEach((m, i) => goC(m, 34 + i * 10, 60, A(m, 'walk')))
  const ready = st.sync(...runners)
  const startX = Math.max(...runners.map(m => m.cx + m.body)) + 3
  startLine.teleport(startX, 0)
  startLine.showAt(startLine.at, 0)
  for (const m of runners) m.hold({ seq: [A(m, 'walk').seq[0]!], ticks: [60] }, 2.2)
  COUNTDOWN.forEach((c, i) => {
    const p = st.add(c, W / 2 - c.w / 2, STAGE_H - c.h - 2)
    p.waitUntil(ready + 0.2 + i * 0.5)
    p.hold(still, i === 3 ? 0.6 : 0.4)
    p.hide()
  })

  // Four legs to the line, each at its own random pace, then flat out past it.
  const legs = 4
  const start = runners[1]!.cx
  const go = runners[0]!.at
  const crossed = runners.map(m => {
    for (let l = 1; l <= legs; l++) {
      const speed = 95 * st.between(0.7, 1.3)
      goC(m, start + ((finish - start) * l) / legs, speed, A(m, 'walk'), speed / 45)
    }
    return m.at
  })
  const won = crossed.indexOf(Math.min(...crossed))
  runners.forEach(m => leave(m, W, 1, 130, A(m, 'walk'), 130 / 45))
  for (const m of runners) {
    dustTrail(st, m, go + 0.1, m.at, 0.22, 0.42, m.alt)
    // Rapidash's mane trails fire as it runs.
    if (m.mon === 'rapidash')
      for (let t = go + 0.05; t < m.at; t += 0.07) {
        const x = cxAt(m, t) - m.w * 0.15
        const p = st.add(FLAME_TRAIL, x - FLAME_TRAIL.w, m.alt + m.head - 6 + st.between(-2, 2))
        p.turnTo(1)
        p.waitUntil(t)
        p.hold(loop(3, 3), 0.18)
        p.hide()
      }
  }
  flag.hold(still, Math.max(...crossed) + 0.6)
  flag.hide()

  // Confetti for the winner; its crown rides with it off the stage.
  const champ = runners[won]!
  for (let i = 0; i < 18; i++) {
    const c = st.add(CONFETTI[i % CONFETTI.length]!, finish + st.between(-50, 30), STAGE_H - 4)
    c.waitUntil(crossed[won]! + i * 0.05)
    c.glide(c.x + st.between(-14, 14), 0, st.between(1.4, 2.2), loop(2, 6))
    c.hide()
  }
  const crown = st.add(CROWN, finish - CROWN.w / 2, champ.alt + champ.head + 2)
  crown.waitUntil(crossed[won]!)
  crown.glide(W + 4 + champ.w / 2 - CROWN.w / 2, crown.alt, (W + 4 + champ.w / 2 - finish) / 130, still)
  crown.hide()

  const end = Math.max(...runners.map(m => m.at), crown.at)
  for (const a of [flags, track]) {
    a.showAt(0, 0)
    a.waitUntil(end)
    a.hide()
  }
  startLine.waitUntil(end)
  startLine.hide()
  return st.done()
}

// ---- Scene 7: a haunting, ended by Hydreigon's Dark Pulse -----------------

const BOO = outlined(
  ['XX..XXX.XXX.X', 'X.X.X.X.X.X.X', 'XX..X.X.X.X.X', 'X.X.X.X.X.X..', 'XX..XXX.XXX.X'],
  '#f4ecff',
  '#5a1f8a',
)
const ZZZ = outlined(['XXX.....', '..X.XXX.', '.X....X.', 'XXX..X..', '....XXX.'], '#bfe3ff', '#24476b')

// A will-o'-wisp: a small blue ghost flame, flickering.
const WISP: Skin = {
  w: 5,
  h: 7,
  art: [
    pix(['..X..', '.XX..', '.XXX.', 'XXoXX', 'XoooX', 'XoWoX', '.XXX.'], { X: '#5b6cff', o: '#9fb4ff', W: '#ffffff' }),
    pix(['...X.', '..XX.', '.XXX.', 'XXoXX', 'XoooX', 'XoWoX', '.XXX.'], { X: '#5b6cff', o: '#9fb4ff', W: '#ffffff' }),
  ],
}

// A fainted ghost's little soul, drifting up.
const PUFF: Skin = {
  w: 7,
  h: 7,
  art: [pix(['.XXXXX.', 'XXXXXXX', 'XkXXXkX', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX', 'X.XX.XX'], { X: '#e8e0ff', k: '#3a2a5a' })],
}

const NOTE: Skin = {
  w: 5,
  h: 7,
  art: [pix(['..XX.', '..X.X', '..X..', '..X..', 'XXX..', 'XXX..', '.X...'], { X: '#c58bff' })],
}

// Hypno's hypnosis rings, pulsing as they fly.
const HYPNO_RING: Skin = {
  w: 11,
  h: 11,
  art: [
    '<circle cx="5.5" cy="5.5" r="2" stroke="#ff8ad8"/><circle cx="5.5" cy="5.5" r="4.5" stroke="#c04bff"/>',
    '<circle cx="5.5" cy="5.5" r="3" stroke="#c04bff"/><circle cx="5.5" cy="5.5" r="5" stroke="#ff8ad8"/>',
  ],
}

// A rift in the dark: opens over frames 0-4, swirls on 4-5.
const PORTAL: Skin = (() => {
  const w = 32
  const h = 44
  const frame = (rx: number, offset = 0) => {
    const ry = Math.min(20, 4 + rx * 1.2)
    return (
      `<ellipse cx="16" cy="22" rx="${rx}" ry="${ry}" fill="#0b0012" stroke="#8a2be2" stroke-width="2"/>` +
      (rx > 4
        ? `<ellipse cx="16" cy="22" rx="${rx - 3}" ry="${ry - 3}" stroke="#ff2d6f" stroke-dasharray="3 2" stroke-dashoffset="${offset}"/>`
        : '')
    )
  }
  return { w, h, art: [frame(2), frame(5), frame(9), frame(12), frame(14), frame(14, 2.5)] }
})()
const PORTAL_OPEN: Anim = { seq: [0, 1, 2, 3, 4], ticks: [5] }
const PORTAL_SWIRL: Anim = { seq: [4, 5], ticks: [6] }
const PORTAL_CLOSE: Anim = { seq: [4, 3, 2, 1, 0], ticks: [4] }

// A dark shockwave ring, growing over its frames.
const RING: Skin = (() => {
  const c = 23.5
  const art = [3, 6, 9, 12, 15, 18, 21].map(
    (r, i) =>
      `<circle cx="${c}" cy="${c}" r="${r}" stroke="#7d2ae8" stroke-width="2" stroke-opacity="${(1 - i * 0.11).toFixed(2)}"/>` +
      `<circle cx="${c}" cy="${c}" r="${Math.max(1, r - 2)}" stroke="#ff2d6f" stroke-opacity="${(0.9 - i * 0.1).toFixed(2)}"/>`,
  )
  return { w: 47, h: 47, art }
})()

// One front of the Dark Pulse: a strip-high arc bulging the way it travels.
const WAVE: Skin = (() => {
  const h = STAGE_H
  const arc = (x: number, b: number) => `M${x} 1Q${x + b} ${h / 2} ${x} ${h - 1}`
  const frame = (b: number) =>
    `<path d="${arc(1, b)}" stroke="#1a0626" stroke-width="5" stroke-opacity=".85"/>` +
    `<path d="${arc(2, b)}" stroke="#9b30ff" stroke-width="2"/>` +
    `<path d="${arc(3, b)}" stroke="#ff3b7a"/>`
  return { w: 16, h, art: [frame(10), frame(12)] }
})()

const PULSE_SPEED = 230

const haunting = (W: number, rand: () => number): Episode => {
  const st = new Stage(W, rand)
  const u = clamp(W * 0.85, 320, 720)
  const mid = W / 2
  const at = (f: number) => mid + f * u
  const idle = (m: Mon) => A(m, 'idle')
  const W2 = (name: string) => SP[name]!.w / 2

  // Drawn back to front: the fog, the wisps and the rift behind the cast.
  const fog = st.add(veil(W, '#1b0830', 0.3), 0)
  const wisps = [-0.36, -0.05, 0.3].map(f => st.add(WISP, at(f) + st.between(-15, 15), st.between(28, 38)))
  const portal = st.add(PORTAL, mid - PORTAL.w / 2, 2)
  const DZ = st.mon('drowzee', -1)
  const HY = st.mon('hypno', -1)
  const GA = st.mon('gastly', { x: at(-0.1) - W2('gastly') }, 4)
  const HA = st.mon('haunter', { x: at(0.08) - W2('haunter') }, 5)
  const MI = st.mon('misdreavus', 1, 7)
  const GE = st.mon('gengar', { x: at(0.42) - W2('gengar') }, -SP.gengar!.h)
  const HD = st.mon('hydreigon', { x: mid - W2('hydreigon') }, 4, glow('hydreigon', '#b98cff'))
  const shade = st.add(silhouette('hydreigon', SP.hydreigon!.anim.idle![0]!, '#c13cff'), HD.x, 4)
  const cast = [DZ, HY, GA, HA, MI, GE]
  const ghosts = new Set<Mon>([GA, HA, MI, GE])

  // Everyone idles until whoever is furthest along; the time they meet at.
  const settle = (...ms: Mon[]) => {
    const t = Math.max(...ms.map(m => m.at))
    for (const m of ms) if (m.at < t) m.hold(idle(m), t - m.at)
    return t
  }
  // A prop over `m`'s head, kept inside the strip.
  const over = (s: Skin, m: Mon, from: number, secs: number, a: Anim, rise = 0) => {
    const p = st.add(s, m.cx - s.w / 2, Math.max(0, Math.min(m.alt + m.head + 1, STAGE_H - s.h - rise)))
    p.waitUntil(from)
    p.glide(p.x, p.alt + rise, secs, a)
    p.hide()
  }
  const flash = (from: number, fill: string, op: number, secs = 0.1) => {
    const f = st.add({ w: W, h: STAGE_H, art: [rect(W, STAGE_H, fill, op)] }, 0)
    f.waitUntil(from)
    f.hold(still, secs)
    f.hide()
  }
  const ring = (cx: number, from: number, inward = false) => {
    const r = st.add(RING, cx - RING.w / 2, 0)
    r.waitUntil(from)
    r.once({ seq: inward ? [6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6], ticks: [3] })
    r.hide()
  }
  const fadeIn = (m: Mon, from: number) => {
    m.waitUntil(from)
    m.blink(idle(m), 0.5, 'in')
  }

  // ---- The haunting begins: lights down, the cast creeps in.
  fog.once({ seq: [0, 1, 2, 3], ticks: [18] })
  goC(DZ, at(-0.42), 38, A(DZ, 'walk'))
  goC(HY, at(-0.28), 38, A(HY, 'walk'))
  GA.turnTo(-1)
  fadeIn(GA, 0.9)
  HA.turnTo(-1)
  fadeIn(HA, 1.6)
  goC(MI, at(0.26), 40, A(MI, 'walk'), 1, 2)
  // Gengar rises out of the floor.
  GE.turnTo(-1)
  GE.waitUntil(2.3)
  GE.glide(GE.x, 0, 0.9, idle(GE))
  const arrived = settle(...cast)
  wisps.forEach((w, i) => {
    w.waitUntil(0.8 + i * 0.5)
    w.blink(FLICKER, 0.3, 'in')
  })
  // The two psychics notice who they're sharing the stage with.
  for (const m of [DZ, HY]) {
    st.pop(BANG, m, arrived + 0.2, 0.6, still)
    m.hold(idle(m), 0.2)
    m.hop(idle(m), 6)
    m.hold(idle(m), 0.5)
  }

  // Gengar's welcome: a grin to the crowd, a cackle, BOO!
  let t = settle(...cast)
  GE.hold(A(GE, 'pose'), 0.7)
  GE.hold(A(GE, 'laugh'), 1.1)
  over(BOO, GE, t + 0.6, 1.1, still, 3)
  for (const m of [DZ, HY]) {
    m.hold(idle(m), t + 0.7 - m.at)
    m.hold(A(m, 'hurt'), 0.5)
  }

  // Haunter sneaks up behind Drowzee and licks it; Drowzee leaps, spins round, sees nobody.
  t = settle(...cast)
  const haHome = HA.x
  HA.blink(idle(HA), 0.3, 'out')
  HA.teleport(DZ.cx - DZ.body - HA.body - 2 - HA.w / 2)
  HA.turnTo(1)
  HA.blink(idle(HA), 0.25, 'in')
  const lick = A(HA, 'lick')
  HA.once(lick)
  const licked = HA.at - duration(lick) * 0.4
  DZ.hold(idle(DZ), licked - DZ.at)
  st.pop(BANG, DZ, licked, 0.7, still)
  DZ.hold(A(DZ, 'hurt'), 0.2)
  DZ.hop(A(DZ, 'hurt'), 9, 0.45)
  HA.blink(idle(HA), 0.2, 'out')
  DZ.turnTo(-1)
  DZ.hold(idle(DZ), 0.7)
  DZ.turnTo(1)
  DZ.hold(idle(DZ), 0.4)
  DZ.turnTo(-1)
  DZ.hold(A(DZ, 'front'), 0.6)
  DZ.turnTo(1)
  HA.teleport(haHome)
  HA.turnTo(-1)
  HA.waitUntil(DZ.at - 0.6)
  HA.blink(idle(HA), 0.25, 'in')

  // Hypno swings its pendulum at Gastly, who goes dizzy and drifts about.
  t = settle(...cast)
  const swing = A(HY, 'swing')
  HY.hold(swing, duration(swing) * 2)
  const ringAlt = GA.alt + GA.head * 0.5 - HYPNO_RING.h / 2
  let landed = 0
  for (const k of [0.3, 0.75]) landed = st.shoot(HYPNO_RING, HY, GA.cx, t + k, 110, ringAlt)
  GA.hold(idle(GA), landed - GA.at)
  GA.hold(A(GA, 'front'), 0.4)
  const dizzyFrom = GA.at
  GA.hold(A(GA, 'spin'), 0.9, 0.7)
  const gaHome = GA.x
  for (const dx of [-8, 8, -6, 0]) {
    GA.turnTo(dx < 0 ? -1 : 1)
    GA.glide(gaHome + dx, GA.alt, 0.45, idle(GA))
  }
  GA.turnTo(-1)
  over(STARS, GA, dizzyFrom, GA.at - dizzyFrom, TWINKLE)
  over(ZZZ, GA, dizzyFrom + 0.6, 1.2, still, 4)

  // Meanwhile Gengar sinks through the floor and pops up behind Hypno: BOO!
  t = settle(...cast)
  const geHome = GE.x
  GE.glide(GE.x, -SP.gengar!.h, 0.6, idle(GE))
  GE.teleport(HY.cx - HY.body - GE.body - 2 - GE.w / 2, -SP.gengar!.h)
  GE.turnTo(1)
  GE.glide(GE.x, 0, 0.6, idle(GE))
  GE.hold(A(GE, 'pose'), 0.4)
  const boo = GE.at
  over(BOO, GE, boo - 0.1, 0.9, still, 3)
  HY.hold(idle(HY), boo - HY.at)
  st.pop(BANG, HY, boo, 0.7, still)
  HY.hop(A(HY, 'hurt'), 11, 0.5)
  HY.hold(A(HY, 'spin'), 0.8, 1.6)
  HY.turnTo(1)
  HY.hold(A(HY, 'front'), 0.5)
  GE.hold(A(GE, 'laugh'), 1.2)
  GE.glide(GE.x, -SP.gengar!.h, 0.5, idle(GE))
  GE.teleport(geHome, -SP.gengar!.h)
  GE.turnTo(-1)
  GE.glide(GE.x, 0, 0.5, idle(GE))

  // Misdreavus sings a ghostly wail; the psychics wince.
  t = settle(...cast)
  MI.hold(A(MI, 'sing'), 1.8)
  for (let i = 0; i < 4; i++) {
    const n = st.add(NOTE, MI.cx - 2 + st.between(-6, 6), MI.alt + MI.head - 4)
    n.waitUntil(t + 0.2 + i * 0.35)
    n.glide(n.x + st.between(-10, 4), STAGE_H - NOTE.h, 1.1, still)
    n.hide()
  }
  for (const m of [DZ, HY]) {
    m.hold(idle(m), t + 0.5 - m.at)
    m.hold(A(m, 'hurt'), 1.1)
  }

  // A haunted dance: the ghosts spin and bounce, the psychics wave their hands
  // trying (and failing) to hypnotise them.
  t = settle(...cast)
  for (const m of cast) {
    if (ghosts.has(m)) {
      m.hold(A(m, 'spin'), 0.8, 1.4)
      m.hop(idle(m), 4)
      m.hop(idle(m), 4)
      m.hold(A(m, 'spin'), 0.6, 1.4)
    } else {
      m.hold(A(m, m === DZ ? 'wave' : 'swing'), 2.2)
    }
  }

  // ---- Thunder. Something is coming: everyone scatters to the edges.
  t = settle(...cast)
  wisps.forEach(w => {
    // They bob about the whole time, then snuff out.
    while (w.at < t - 0.9) w.glide(clamp(w.x + st.between(-12, 12), 4, W - 10), st.between(26, 38), 0.9, FLICKER)
    w.hold(FLICKER, Math.max(0, t - w.at))
    w.blink(FLICKER, 0.3, 'out')
  })
  flash(t + 0.1, '#ffffff', 0.55)
  flash(t + 0.32, '#ffffff', 0.35)
  for (const m of cast) {
    over(BANG, m, t + 0.15, 0.6, still)
    m.hold(idle(m), 0.15)
    m.hop(idle(m), 5)
  }
  const spots: [Mon, number][] = [[DZ, -0.44], [HY, -0.33], [GA, -0.22], [HA, 0.22], [MI, 0.33], [GE, 0.44]]
  for (const [m, f] of spots) {
    const g = ghosts.has(m)
    goC(m, at(f), g ? 95 : 70, g ? idle(m) : A(m, 'walk'), g ? 1 : 2, g ? 2 : 0)
    m.turnTo(f < 0 ? 1 : -1)
  }

  // ---- Hydreigon arrives through a rift: a shadow first, then the real thing.
  t = settle(...cast)
  portal.waitUntil(t + 0.2)
  portal.once(PORTAL_OPEN)
  const opened = portal.at
  portal.hold(PORTAL_SWIRL, 1.9)
  shade.waitUntil(opened + 0.3)
  shade.hold(still, 0.5)
  const hdFrame = SP.hydreigon!.anim.idle![0]!
  let ft = shade.at
  for (let d = 0.16; ft < opened + 1.6; d = Math.max(0.04, d * 0.8)) {
    shade.showAt(ft, -1)
    HD.showAt(ft, hdFrame)
    ft += d
    HD.showAt(ft, -1)
    shade.showAt(ft, 0)
    ft += d
  }
  shade.showAt(ft, -1)
  shade.waitUntil(ft)
  HD.waitUntil(ft)
  portal.waitUntil(ft)
  portal.once(PORTAL_CLOSE)
  portal.hide()

  // A roar that shakes the stage; the haunters cower.
  const roarAt = HD.at
  HD.hold(A(HD, 'roar'), 1.3)
  ring(HD.cx, roarAt + 0.1)
  ring(HD.cx, roarAt + 0.45)
  flash(roarAt + 0.1, '#ff2d6f', 0.22, 0.15)
  for (const m of cast) {
    m.hold(idle(m), roarAt + 0.15 - m.at)
    m.hold(A(m, 'hurt'), 1.1)
  }

  // Gengar, bold as ever, floats up and tries a BOO on it. It does not go well.
  t = settle(...cast, HD)
  goC(GE, mid + HD.body + GE.body + 6, 70, idle(GE), 1, 2, -1)
  GE.hold(A(GE, 'pose'), 0.5)
  over(BOO, GE, GE.at - 0.35, 0.9, still, 3)
  HD.hold(idle(HD), GE.at - HD.at)
  HD.turnTo(1)
  HD.hold(idle(HD), 0.8)
  const growl = HD.at
  HD.hold(A(HD, 'roar'), 0.8)
  ring(HD.cx, growl + 0.05)
  GE.hold(idle(GE), growl + 0.1 - GE.at)
  st.pop(BANG, GE, growl + 0.1, 0.6, still)
  GE.hold(A(GE, 'hurt'), 0.25)
  goC(GE, at(0.44), 170, A(GE, 'hurt'), 1, 0, -1)
  GE.hold(A(GE, 'hurt'), 0.6)

  // ---- Dark Pulse: it gathers the dark, then lets it go both ways at once.
  t = settle(...cast, HD)
  HD.hold(A(HD, 'front'), 0.3)
  HD.hold(A(HD, 'roar'), 1.0)
  ring(HD.cx, t + 0.3, true)
  ring(HD.cx, t + 0.65, true)
  const fire = HD.at
  HD.hold(A(HD, 'roar'), 1.8)
  for (const k of [0, 0.2, 0.4]) ring(HD.cx, fire + k)
  const tint = st.add(veil(W, '#2a003f', 0.36, 3), 0)
  tint.waitUntil(fire)
  tint.hold({ seq: [2, 1, 2, 0, 2, 1], ticks: [5] }, 1.8)
  tint.hide()
  for (const dir of [1, -1] as const) {
    for (const k of [0, 0.18, 0.36]) {
      const start = dir === 1 ? HD.cx + HD.body - WAVE.w / 2 : HD.cx - HD.body - WAVE.w / 2
      const wave = st.add(WAVE, start, 0)
      wave.turnTo(dir)
      wave.waitUntil(fire + k)
      const end = dir === 1 ? W + 4 : -WAVE.w - 4
      wave.glide(end, 0, Math.abs(end - start) / PULSE_SPEED, FLICKER)
      wave.hide()
    }
  }

  // Each one is struck as the first front reaches it, knocked back, and gone.
  for (const m of cast) {
    const dir: Face = m.cx < mid ? -1 : 1
    const hit = fire + Math.max(0.05, (Math.abs(m.cx - HD.cx) - HD.body - m.body) / PULSE_SPEED)
    m.hold(A(m, 'hurt'), Math.max(0, hit - m.at))
    st.spark(m.cx, m.alt + m.head * 0.5, hit, true)
    m.hold(A(m, 'hurt'), 0.35)
    m.hop(A(m, 'hurt'), 7, 0.45, m.x + dir * 16)
    if (m === GE) {
      // Gengar is sent spinning clean off the stage.
      const edge = dir === 1 ? W + 4 : -m.w - 4
      m.glide(edge, m.alt + 6, Math.abs(edge - m.x) / 160, A(m, 'spin'), 1.8)
      m.hide()
    } else if (ghosts.has(m)) {
      m.blink(A(m, 'hurt'), 0.5, 'out')
      const soul = st.add(PUFF, m.cx - PUFF.w / 2, Math.min(STAGE_H - PUFF.h, m.alt + m.head * 0.5))
      soul.waitUntil(m.at)
      soul.glide(soul.x + dir * 4, STAGE_H - PUFF.h, 1.0, still)
      soul.hide()
    } else {
      m.hold(A(m, 'spin'), 0.6, 1.6)
      over(STARS, m, m.at, 0.6, TWINKLE)
      m.hold(A(m, 'front'), 0.6)
      m.blink(A(m, 'front'), 0.4, 'out')
    }
  }

  // ---- Victory: a spin, two bounces, a triumphant roar, a crown.
  const cleared = Math.max(...cast.map(m => m.at))
  HD.hold(idle(HD), Math.max(0.2, cleared - HD.at + 0.2))
  HD.hold(A(HD, 'spin'), 0.9, 1.3)
  HD.hop(A(HD, 'front'), 6, 0.35)
  HD.hop(A(HD, 'front'), 6, 0.35)
  const cheer = HD.at
  HD.hold(A(HD, 'roar'), 1.4)
  over(CROWN, HD, cheer, 1.6, still)
  for (let i = 0; i < 5; i++) st.spark(HD.cx + st.between(-30, 30), st.between(8, 36), cheer + 0.15 + i * 0.25)
  HD.hold(A(HD, 'front'), 0.5)

  // ...and back through the rift it goes, taking the dark with it.
  portal.waitUntil(HD.at)
  portal.once(PORTAL_OPEN)
  portal.hold(PORTAL_SWIRL, 0.6)
  HD.hold(A(HD, 'front'), portal.at - 0.4 - HD.at)
  HD.blink(A(HD, 'front'), 0.4, 'out')
  portal.once(PORTAL_CLOSE)
  portal.hide()
  fog.waitUntil(portal.at)
  fog.once({ seq: [3, 2, 1, 0], ticks: [14] })
  fog.hide()
  return st.done()
}

export const SCENES: ((W: number, rand: () => number) => Episode)[] = [
  boxing, love, rollout, race, psychic, fireFight, haunting, grassFight, seaScene, electricBrawl, snorlaxLift,
  tagTeam, ancientBattle, iceFight, birdsCalmed,
]
