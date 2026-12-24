import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Act, Limit, Pet, Pose, Stats } from '../types'

const FRAME_MS = 1000
const STATS_MS = 10_000
const DONE_MS = 10_000
const POKE_MS = 4000
// Clicks closer together than this add up, and this many annoy the pet.
const POKE_GAP_MS = 2000
const POKES_TO_ANNOY = 5

const pet = atom({ plugin: 'statusline-pet', key: 'pet' } as const, {
  pose: 'idle',
  act: 'sleep',
  frame: 0,
  now: 0,
  isNoel: false,
  line: '',
} as Pet)
const stats = atom({ plugin: 'statusline-pet', key: 'stats' } as const, null as Stats | null)

const TOOL_POSE: Record<string, Pose> = {
  Edit: 'editing',
  Write: 'editing',
  NotebookEdit: 'editing',
  Read: 'reading',
  Grep: 'reading',
  Glob: 'reading',
  WebSearch: 'reading',
  WebFetch: 'reading',
  ToolSearch: 'reading',
  AskUserQuestion: 'waiting',
  ExitPlanMode: 'waiting',
}

const POSE_COLOR: Record<Pose, string> = {
  idle: '#af875f',
  thinking: '#d7875f',
  reading: '#d7875f',
  editing: '#d7875f',
  running: '#d7875f',
  waiting: '#e0b83c',
  done: '#5fb878',
  error: '#e5534b',
  poked: '#e07ab0',
  grumpy: '#e5534b',
}

export const LINES: Record<Pose, readonly string[]> = {
  idle: [
    'Zzz... five more minutes.',
    "I'm not sleeping, I'm garbage collecting.",
    'Poke me when you need a hero.',
    'Dreaming of green builds...',
    'Will code for snacks.',
    'So quiet. Did we ship it?',
    'Stretch break! You too, human.',
    'I counted all the pixels. Twice.',
    'Do androids dream of electric snacks?',
    'I alphabetized your semicolons.',
    'My other pet is a mainframe.',
    'Loading enthusiasm... 99%.',
    'I would water the plants. We have none.',
    'Still here. Still adorable.',
    'Is it lunch in any time zone?',
    'Drink some water, human.',
    'I named all your branches. Hi, Kevin.',
    'Boredom level: refactoring for fun.',
    'Ask me anything. Except regex.',
  ],
  thinking: [
    'Hmm... let me cook.',
    'Thinking so hard my pixels hurt.',
    'Plot twist incoming...',
    'Consulting my rubber duck.',
    'Big brain time.',
    'Hold on, I had it a second ago.',
    'One does not simply guess.',
    'Let me sleep on it. Kidding!',
    'Connecting the dots. So many dots.',
    'My hamster wheel is at full speed.',
    'It depends. It always depends.',
    'Warming up both brain cells.',
    'Shh... the idea is almost here.',
    'What would a senior pet do?',
    'Weighing my options. They are heavy.',
    'Have we tried naming it better?',
  ],
  reading: [
    'Reading... with tiny square eyes.',
    'Who wrote this? Oh. Was it me?',
    'Ooh, a comment! How rare.',
    'Looking for clues, detective style.',
    'I read the docs. Yes, really.',
    'So many files, so few eyes.',
    'Chapter one: import everything.',
    'This plot has too many callbacks.',
    'A TODO from 2019. Vintage!',
    'Scrolling, scrolling, scrolling...',
    'Aha! Page 42. Of course.',
    'The butler did it. In utils.',
    'No spoilers, please.',
    'Reading between the lines of code.',
  ],
  editing: [
    'Tap tap tap... art!',
    'Moving semicolons with love.',
    'Trust me, I have two arms.',
    'Tidying up. Mind the wet paint.',
    'Fewer bugs, more hugs.',
    'This line sparks joy. That one, no.',
    'Measure twice, commit once.',
    'Ctrl+Z is my safety net.',
    'A little off the top? Sure.',
    'Tabs or spaces? I will never tell.',
    'Beep boop, new code coming through.',
    'I put the fun in function.',
    'Hand-crafted, pixel by pixel.',
    'Renaming things: the final boss.',
    'Out with the old, in with the bold.',
  ],
  running: [
    'Run, little legs, run!',
    'Gotta go fast!',
    'Cardio day. Again.',
    'Please be green, please be green...',
    'Brb, chasing a process.',
    'Leg day is every day here.',
    'Hold my coffee!',
    'Are we there yet?',
    'Go go gadget terminal!',
    'Faster than your CI, I promise.',
    'Commands go brrr.',
    'I should have stretched first.',
    'Running with scissors? Never.',
    'Catch you at the exit code!',
  ],
  waiting: [
    'Psst! I need you, human.',
    'Hello? Is it me you are looking for?',
    'Your move, boss!',
    'Waving very politely over here.',
    'Yes? No? Maybe? Pick one!',
    'Knock knock. It is me, a prompt.',
    'I will just stand here. Cutely.',
    'Tick tock, dear human.',
    'Permission to be awesome?',
    'I brought a question for you!',
    'Earth to human, come in!',
    'Say yes. Or no. I am not picky.',
  ],
  done: [
    'Ta-da!',
    'Nailed it! High five!',
    'Done! Snack time?',
    'And that is how we do it.',
    'Mission accomplished, boss!',
    'Boom! Next, please.',
    'Easy peasy, lemon squeezy.',
    'Another one for the fridge door.',
    'I would like to thank my pixels.',
    'Take a bow, team!',
    'Shipped with love.',
    'That deserves a cookie.',
    'Who is a good pet? Me!',
  ],
  error: [
    'Ouch. That was not me. Probably.',
    'Well, that escalated quickly.',
    'Have you tried turning me off and on?',
    'I tripped over the internet.',
    'That is not a bug, it is a surprise.',
    'Oopsie. Deep breaths, everyone.',
    'We do not talk about this one.',
    'Plan B it is. Or plan C.',
    'My lucky pixel fell off.',
    'It worked in my dream.',
  ],
  poked: [
    'Hehe, that tickles!',
    'Boop! Got me.',
    'Aww, I like you too.',
    'Eek! Warn me first!',
    'Again! Again!',
    'You found the secret button.',
    'Boop received. Boop returned!',
    'That is my good side!',
    'Ha! Right in the pixels!',
    'Beep! You have reached the pet.',
    'One boop a day keeps bugs away.',
    'Hi hi hi!',
    'Careful, I am full of coffee.',
  ],
  grumpy: [
    'Hey! I am not a button!',
    'Okay, okay! I am awake!',
    'Stop poking, start coding!',
    'Everything is spinning...',
    'I am telling HR.',
    'Personal space, please!',
    'I bite. Softly, but I bite.',
    'That is it. I am unionizing.',
    'Do you poke your colleagues too?',
    'Grrr! ...was that scary?',
    'My pixels are not a stress ball!',
  ],
}

const NOEL_LINES = [
  'Ho ho ho! Merry commits!',
  'Is this hat making my code look big?',
  'Dear Santa: zero merge conflicts, please.',
  'Snow outside, no bugs inside.',
  'Never deploy on Christmas Eve!',
  'I am on the nice list. I checked twice.',
  'Jingle bells, no code smells!',
  'All I want for Christmas is green CI.',
  'Rudolph would pass this review.',
  'I left cookies for Santa. In the cache.',
] as const

const FULL_LINES = [
  'My brain is getting full. /compact?',
  'So many tokens, so little head.',
] as const

const LATE_LINES = [
  'It is late. Even the bugs are asleep.',
  'Psst. Bed is a feature too.',
  'Burning the midnight tokens, are we?',
] as const
const MORNING_LINES = [
  'Good morning! Coffee first, code later.',
  'Rise and shine and git pull!',
] as const
const MONDAY_LINES = ['Monday again? Who approved that?', 'New week, new branches!'] as const
const FRIDAY_LINES = ['It is Friday! Step away from prod.', 'Weekend loading... almost there.'] as const

/** What suits only this hour or day, by the person's own clock. */
export function momentLines(now: number): readonly string[] {
  const date = new Date(now)
  const hour = date.getHours()
  const day = date.getDay()
  return [
    ...(hour >= 22 || hour < 5 ? LATE_LINES : []),
    ...(hour >= 5 && hour < 10 ? MORNING_LINES : []),
    ...(day === 1 ? MONDAY_LINES : []),
    ...(day === 5 ? FRIDAY_LINES : []),
  ]
}

/** Words that go with an act. They leave with it, so the pet never talks of a prop it has put down. */
export const ACT_LINES: Partial<Record<Act, readonly string[]>> = {
  coffee: ['Espresso yourself!', 'Coffee in, code out.', 'Java. The good kind.'],
  dance: ['Shake it like a flaky test!', 'Dance like nobody is reviewing.'],
  juggle: ['Three balls, zero race conditions.', 'Look, I am multithreading!'],
  handstand: ['The code looks fine from down here.', 'Stack overflow? Stack upside down!'],
  fishing: ['Fishing for bugs. Not phishing!', 'Shh, you will scare the fish.'],
  guitar: ['This one is called Merge in C minor.', 'Any requests? Not pull ones.'],
  balloon: ['Up, up and a-deploy!', 'This balloon is my cloud storage.'],
  lift: ['One more rep-ository!', 'I lift. Mostly heavy dependencies.'],
  game: ['One more level, then work.', 'Paused? You cannot pause online!'],
  yoga: ['Ommm... inhale code, exhale bugs.', 'I am one with the terminal.'],
  pizza: ['Pizza: the original pie chart.', 'Sharing is caring. Not this slice.'],
  gift: ['For me? You should not have!', 'I hope it is a bigger context window.'],
  tree: ['A binary tree, with ornaments.', 'O Christmas tree, O sorted tree!'],
  snowman: ['Meet Frosty, our cold cache.', 'He is cool. Literally.'],
  cane: ['Sweet! A shepherd hook. useCandy().', 'Peppermint-driven development.'],
  duck: ['The duck says: check the config.', 'Quack twice if it is DNS.'],
  bulb: ['Wait... wait... got it!', 'I have a bright idea!'],
  cook: ['Order up! One fresh idea.', 'Flipping bits and eggs.'],
  crystal: ['I foresee... a missing semicolon.', 'The orb says: read the logs.'],
  board: ['Let me draw you a diagram.', 'Boxes and arrows. Mostly arrows.'],
  book: ['A real page-turner, this file.', 'Once upon a time, in main...'],
  magnifier: ['Elementary, my dear human.', 'I spy a suspicious bracket.'],
  news: ['Breaking news: nothing broke!', 'Extra, extra! Read all the diffs!'],
  telescope: ['Land ahoy! I see the function!', 'I see your bug from here.'],
  laptop: ['Hacking into the mainframe. Politely.', 'Clickety clack, clickety clack.'],
  hammer: ['If it fits, it ships. Bonk!', 'Everything looks like a nail.'],
  paint: ['A happy little function, right here.', 'Move over, Picasso.'],
  broom: ['Sweeping bugs, not under the rug.', 'Spring cleaning for spaghetti code.'],
  wand: ['Abraca-refactor!', 'Sufficiently advanced technology!'],
  chase: ['Come back here, little bug!', 'It is a feature! Catch it anyway!'],
  skate: ['Kickflip into production!', 'Rolling out. Not rolling back.'],
  jetpack: ['Houston, we have lift-off!', 'To the cloud! The fluffy kind.'],
  treadmill: ['Infinite loop, but healthy.', 'Running in place. Like a while(true).'],
  sign: ['Sign here, please!', 'Read the sign, human!'],
  bell: ['Ding ding! Room service for you!', 'Ring ring! Decision time!'],
  hourglass: ['No rush. The sand is patient.', 'Time flies. I just stand.'],
  megaphone: ['ATTENTION, HUMAN! Please. Thanks.', 'Is this thing on? HELLO!'],
  confetti: ['Party time! I will sweep later.', 'Confetti! Garbage-collect that.'],
  trophy: ['Best pet, fifth year in a row.', 'And the winner is... us!'],
  fireworks: ['Ooooh! Aaaah!', 'Boom, but the good kind!'],
  cake: ['The cake is not a lie!', 'Make a wish! Zero bugs.'],
  cool: ['Deal with it.', 'Too cool for try-catch.'],
  flag: ['One small step for a pet...', 'I claim this commit!'],
  fire: ['This is fine.', 'Cozy in here, is it not?'],
  firstaid: ['Just a flesh wound!', 'Is there a debugger in the house?'],
  storm: ['My own cloud. Not the good kind.', 'Every bug has a silver lining.'],
  ghost: ['Boo! A null pointer!', '404: courage not found.'],
}

type Said = { pose: Pose; line: string; at: number; act: Act | null }

/**
 * What the pet says now. A line stays long enough to be read, though the pose
 * may change every second; one that matters to the person comes at once.
 */
export function speak(
  last: Said | null,
  pose: Pose,
  now: number,
  isNoel: boolean,
  percent: number,
  act: Act | null = null,
): Said {
  const age = last === null ? Infinity : now - last.at
  const isUrgent = pose === 'poked' || pose === 'grumpy' || pose === 'waiting' || pose === 'done' || pose === 'error'
  const isDue =
    last === null ||
    (last.act !== null && last.act !== act && age >= 4_000) ||
    (pose === last.pose ? age >= (pose === 'idle' ? 20_000 : 9_000) : isUrgent || age >= 4_000)
  if (!isDue) return last

  const isChatty = pose === 'idle' || pose === 'thinking'
  const isFresh = (line: string) => line !== last?.line
  const fitting = (act === null ? [] : ACT_LINES[act] ?? []).filter(isFresh)
  // Half the time about the act, so that its few lines do not wear out.
  if (act !== null && fitting.length > 0 && Math.random() < 0.5)
    return { pose, line: fitting[Math.floor(Math.random() * fitting.length)] ?? '', at: now, act }

  const lines = [
    ...LINES[pose],
    ...(pose === 'idle' ? momentLines(now) : []),
    ...(isNoel && pose === 'idle' ? NOEL_LINES : []),
    ...(percent >= 80 && isChatty ? FULL_LINES : []),
  ].filter(isFresh)
  const line = lines[Math.floor(Math.random() * lines.length)] ?? ''
  return { pose, line, at: now, act: null }
}

/** The three rows of the pet, nine cells each. */
export function drawPet(pose: Pose, frame: number): [string, string, string] {
  const top = ' ▐▛███▜▌ '
  const mid = '▝▜█████▛▘'
  const legs = '  ▘▘ ▝▝  '
  const shut = ' ▐█████▌ '
  const left = ' ▐▟███▟▌ '
  const right = ' ▐▙███▙▌ '
  const armsTop = '▗▟▛███▜▙▖'
  const armsMid = ' ▜█████▛ '
  const isEven = frame % 2 === 0

  switch (pose) {
    case 'thinking':
      return [[top, left, shut, right][frame % 4] ?? top, mid, legs]
    case 'reading':
      return [isEven ? left : right, mid, legs]
    case 'editing':
      return isEven
        ? ['▗▟▛███▜▌ ', ' ▜█████▛▘', legs]
        : [' ▐▛███▜▙▖', '▝▜█████▛ ', legs]
    case 'running':
      return [top, mid, isEven ? ' ▝▘   ▝▘ ' : '   ▘▘▝▝  ']
    case 'waiting':
      return isEven ? [armsTop, armsMid, legs] : [top, mid, legs]
    case 'done':
      return isEven ? [armsTop, armsMid, '  ▝▘ ▝▘  '] : [top, mid, legs]
    case 'error':
    case 'grumpy':
      return [shut, mid, legs]
    case 'poked':
      return isEven ? [armsTop, armsMid, legs] : [top, mid, legs]
    case 'idle':
      return [frame % 6 === 0 ? top : shut, mid, legs]
  }
}

export const ACTS: Record<Pose, readonly Act[]> = {
  idle: ['sleep', 'coffee', 'dance', 'juggle', 'handstand', 'fishing', 'guitar', 'balloon', 'lift', 'game', 'yoga', 'pizza'],
  thinking: ['duck', 'bulb', 'coffee', 'cook', 'crystal', 'board'],
  reading: ['book', 'magnifier', 'news', 'telescope'],
  editing: ['laptop', 'hammer', 'paint', 'broom', 'wand'],
  running: ['chase', 'skate', 'jetpack', 'treadmill'],
  waiting: ['sign', 'bell', 'hourglass', 'megaphone'],
  done: ['confetti', 'trophy', 'fireworks', 'cake', 'cool', 'flag'],
  error: ['fire', 'firstaid', 'storm', 'ghost'],
  poked: ['love', 'tickle', 'jump', 'flower', 'wink', 'spin'],
  grumpy: ['dizzy', 'steam', 'boxing', 'tableflip'],
}

/** Idle acts for December only. */
export const NOEL_ACTS: readonly Act[] = ['gift', 'tree', 'snowman', 'cane']

const ACT_MS = 12_000

type Performed = { pose: Pose; act: Act; at: number }

/**
 * What the pet does now, picked at random so that sessions side by side differ.
 * It changes with the pose, and in a long pose every so often, never to the same.
 */
export function perform(last: Performed | null, pose: Pose, now: number, isNoel = false): Performed {
  if (last !== null && last.pose === pose && now - last.at < ACT_MS) return last
  const all = isNoel && pose === 'idle' ? [...ACTS.idle, ...NOEL_ACTS] : ACTS[pose]
  const others = all.filter(act => act !== last?.act)
  const acts = others.length > 0 ? others : all
  return { pose, act: acts[Math.floor(Math.random() * acts.length)] ?? 'sleep', at: now }
}

/** Cells across the pet with what it holds: its own nine and two to its right. */
export const ACT_WIDTH = 11

type Piece = { cells: string; color?: string; back?: string }
// Colors by row, two a cell each way, as the quarter blocks have it.
type Pixels = (string | null)[][]
/** Left, top and rows of paint: a letter of PAINT, `P` the pet's own, `_` nothing, `.` as it was. */
type Sprite = readonly [x: number, y: number, ...rows: string[]]

const PAINT: Record<string, string> = {
  R: '#e5534b', Y: '#e0b83c', G: '#5fb878', B: '#5f9df7', K: '#e07ab0',
  W: '#d8d3c4', S: '#8a8f98', D: '#5c616b', N: '#9a6b42', O: '#e0963c', X: '#1c1c1c',
}

const EYES_OPEN = ' ▐▛███▜▌ '
const EYES_SHUT = ' ▐█████▌ '
const ARMS_OUT = '▝▜█████▛▘'
const LEGS = '  ▘▘ ▝▝  '
const NO_LEGS = ' '.repeat(9)
const MUG_AT_MOUTH: Sprite = [8, 2, 'WWWW', 'WWWW']
const NO_ARMS: readonly Sprite[] = [[0, 2, '___'], [15, 2, '__']]

/**
 * The pet's rows for an act and what it holds, painted over it in order. The
 * right hand ends at 16,2; a cell shows two colors at most, nothing being one.
 */
function stage(pose: Pose, act: Act, frame: number): { rows: readonly string[]; sprites: readonly Sprite[] } {
  const isEven = frame % 2 === 0
  const own = drawPet(pose, frame)
  const armsUp = drawPet('waiting', 0)
  const open = [EYES_OPEN, ARMS_OUT, LEGS]
  switch (act) {
    case 'sleep':
      // A bubble at the nose, in and out with each breath.
      return { rows: [EYES_SHUT, ARMS_OUT, LEGS], sprites: [isEven ? [8, 2, 'BB'] : [8, 2, 'BBBB', 'BBBB']] }
    case 'coffee':
      return frame % 4 < 2
        ? { rows: open, sprites: [[16, 0, isEven ? '.S..' : '..S.', isEven ? '..S.' : '.S..', 'WWWWW', 'WWWW.']] }
        : { rows: [EYES_SHUT, ARMS_OUT, LEGS], sprites: [...NO_ARMS, MUG_AT_MOUTH] }
    case 'dance':
      // A maraca in each hand.
      return isEven
        ? { rows: ['▗▟▛███▜▌ ', ' ▜█████▛▘', ' ▝▘  ▝▝  '], sprites: [[0, 0, 'RR', 'RR'], [16, 2, 'YY', 'YY']] }
        : { rows: [' ▐▛███▜▙▖', '▝▜█████▛ ', '  ▘▘  ▝▘ '], sprites: [[16, 0, 'YY', 'YY'], [0, 2, 'RR', 'RR']] }
    case 'juggle': {
      const [a = '', b = '', c = ''] = ['RYB', 'BRY', 'YBR'][frame % 3] ?? 'RYB'
      return { rows: open, sprites: [[16, 0, `..${b}${b}..`, `${a}${a}..${c}${c}`, 'PPPPP']] }
    }
    case 'handstand':
      return { rows: [isEven ? '  ▌▌ ▐▐  ' : ' ▐▌   ▐▌ ', '▗▟█████▙▖', ' ▐▙███▟▌ '], sprites: [] }
    case 'fishing':
      return frame % 4 < 3
        ? { rows: open, sprites: [[16, 0, '..NNS.', 'NN..S.', 'P...S.', isEven ? '....S.' : '......', 'BBBBBB']] }
        : { rows: armsUp, sprites: [[16, 0, '..NNS.', 'NN..S.', '..OOOO', '...OO.', 'BBBBBB']] }
    case 'duck':
      return { rows: open, sprites: [[16, 0, isEven ? '.RYY..' : '..YY..', isEven ? '..YYYY' : '.RYYYY', 'PPPPP']] }
    case 'bulb':
      return { rows: open, sprites: [[16, 0, ...(isEven ? ['YYYY', 'YYYY'] : ['SSSS', 'SSSS']), '_DD.']] }
    case 'book': {
      const page = (['....', 'WW..', '..WW'] as const)[frame % 3] ?? '....'
      return { rows: own, sprites: [...NO_ARMS, [8, 1, page], [4, 2, 'RRRRDDRRRR', 'RRRRDDRRRR'], [2, 3, 'PP'], [14, 3, 'PP']] }
    }
    case 'laptop':
      // Seen from behind its lid, the hands taking turns at the keys.
      return {
        rows: open,
        sprites: [
          ...NO_ARMS,
          [4, 2, 'SSSSSSSSSS', 'SSSSWWSSSS', 'DDDDDDDDDD'],
          isEven ? [1, 2, 'PP'] : [2, 3, 'P'],
          isEven ? [15, 3, 'P'] : [15, 2, 'PP'],
        ],
      }
    case 'hammer':
      return isEven
        ? { rows: [' ▐▛███▜▙▖', '▝▜█████▛ ', LEGS], sprites: [[15, 0, 'SSSS'], [16, 1, 'NN']] }
        : { rows: open, sprites: [[18, 1, 'SS', 'SS', 'SS'], [16, 2, 'NN'], [21, 1, 'Y', '.', 'Y'], [16, 4, 'YYYYYY']] }
    case 'chase':
      // A bug always just out of reach of both hands.
      return { rows: own, sprites: [[16, 2, 'PP'], isEven ? [18, 3, 'G.G.', 'GGG.'] : [18, 3, '.G.G', '.GGG']] }
    case 'sign':
      return isEven
        ? { rows: armsUp, sprites: [[16, 0, 'SRRRR', 'SRRRR', 'S']] }
        : { rows: open, sprites: [[16, 0, 'SRRR', 'SRRRRR', 'S']] }
    case 'confetti':
      return {
        rows: own,
        sprites: isEven
          ? [[18, 0, 'R..B'], [18, 2, '.Y.K'], [18, 4, 'G..R']]
          : [[18, 0, 'K..G'], [18, 2, 'B..Y'], [18, 4, '.R']],
      }
    case 'trophy':
      return { rows: open, sprites: [[16, 0, 'YYYY', '.YY.', isEven ? 'YYYY' : 'OOOO']] }
    case 'love':
      return {
        rows: open,
        sprites: [isEven ? [16, 0, '.R..R.', 'RRRRRR', '_RRRR.', '..RR..'] : [16, 1, '..RRRR', '...RR.']],
      }
    case 'tickle':
      return {
        rows: isEven
          ? ['▗▟█████▌ ', ' ▜█████▛▘', ' ▝▘  ▝▝  ']
          : [' ▐█████▙▖', '▝▜█████▛ ', '  ▘▘  ▝▘ '],
        sprites: [],
      }
    case 'jump':
      return { rows: isEven ? armsUp : open, sprites: [[18, 0, 'RR', 'RR', '..', 'RR']] }
    case 'dizzy':
      return {
        rows: [isEven ? ' ▐▟███▜▌ ' : ' ▐▛███▟▌ ', ARMS_OUT, LEGS],
        sprites: isEven ? [[0, 0, 'YY'], [18, 1, 'YY']] : [[0, 1, 'YY'], [18, 0, 'YY']],
      }
    case 'steam':
      return {
        rows: [EYES_SHUT, ARMS_OUT, LEGS],
        sprites: isEven ? [[0, 0, 'S'], [18, 0, 'S.S']] : [[1, 0, 'S'], [18, 0, '.S.S', 'S.S']],
      }
    case 'fire':
      // This is fine.
      return {
        rows: [frame % 4 < 2 ? EYES_OPEN : EYES_SHUT, ARMS_OUT, LEGS],
        sprites: [...NO_ARMS, MUG_AT_MOUTH, isEven ? [17, 1, '..Y.', '.OO.', 'OOOO', 'OOOO'] : [17, 1, '.Y..', '.OOO', 'OOOO', 'OOOO']],
      }
    case 'guitar':
      return {
        rows: [isEven ? EYES_OPEN : EYES_SHUT, ARMS_OUT, LEGS],
        sprites: [
          [4, 2, 'OOOOOONNNNNNNNNN', 'OOOOOO....PP'],
          [6, isEven ? 2 : 3, 'PP'],
          isEven ? [18, 0, '.KK', 'KK'] : [20, 0, 'BB', 'B'],
        ],
      }
    case 'balloon':
      return { rows: open, sprites: [isEven ? [16, 0, '.RRRR', '.RRRR', 'PPS'] : [16, 0, '..RRRR', '..RRRR', 'PP.S']] }
    case 'lift':
      return isEven
        ? { rows: armsUp, sprites: [[0, 0, 'SS', 'PP'], [16, 0, 'SSSS', 'PP']] }
        : { rows: open, sprites: [[0, 2, 'PP', 'SS'], [16, 2, 'PP..', 'SSSS']] }
    case 'game':
      return {
        rows: open,
        sprites: [
          ...NO_ARMS,
          [4, 2, 'DDDDDDDDDD', 'DDDDDDDDDD'],
          [4, 2, isEven ? 'DW' : 'WD'],
          [12, 2, isEven ? 'RD' : 'DR'],
          [2, 3, 'PP'],
          [14, 3, 'PP'],
        ],
      }
    case 'yoga':
      return {
        rows: [EYES_SHUT, ARMS_OUT, '  ▀▀▀▀▀  '],
        sprites: isEven ? [[0, 0, 'Y'], [18, 0, 'Y..Y']] : [[1, 1, 'Y'], [19, 1, 'YY']],
      }
    case 'pizza':
      // Smaller with each bite.
      return ([
        { rows: open, sprites: [[16, 0, 'NNNNNN', 'YYYYYY', 'PPYY', '..Y']] },
        { rows: open, sprites: [[16, 0, '..NNNN', '..YYYY', 'PPYY']] },
        { rows: [EYES_SHUT, ARMS_OUT, LEGS], sprites: [[16, 0, '....NN', '....YY', 'PP']] },
      ] as const)[frame % 3] ?? { rows: open, sprites: [] }
    case 'gift':
      return frame % 4 < 3
        ? { rows: open, sprites: [[18, 1, 'YY'], [16, 2, ...Array<string>(4).fill('BBYYBB')]] }
        : { rows: armsUp, sprites: [[16, 0, 'BBYYBB', '__'], [16, 2, '______', 'BBYYBB', 'BBYYBB', 'BBYYBB']] }
    case 'tree':
      return {
        rows: open,
        sprites: [
          [16, 0, '..YY..', '.GGGG.', '_GGGG_', 'GGGGGG', '..NN..'],
          isEven ? [18, 2, 'RG', 'GR'] : [18, 2, 'GY', 'YG'],
        ],
      }
    case 'snowman':
      return {
        rows: isEven ? open : armsUp,
        sprites: [[16, 0, '_WWWWW', isEven ? '_WXWXW' : '_WWWWW', '__RRRR', '__WWWW'], [16, 4, 'WWWWWW', 'WWWWWW']],
      }
    case 'cane':
      return {
        rows: open,
        sprites: [isEven
          ? [16, 0, 'RRWWRR', 'WW..WW', 'RR', 'WW', 'RR', 'WW']
          : [16, 0, 'WWRRWW', 'RR..RR', 'WW', 'RR', 'WW', 'RR']],
      }
    case 'cook':
      // An egg, flipped over a pan.
      return { rows: open, sprites: [[16, 2, 'PPDDDD', '..DDDD'], [18, isEven ? 1 : 0, 'YYYY']] }
    case 'crystal':
      return {
        rows: own,
        sprites: [[16, 0, '.BBBB.', 'BBBBBB', 'BBBBBB', 'DDDDDD'], isEven ? [18, 0, 'BW'] : [18, 1, 'WB']],
      }
    case 'board':
      return {
        rows: open,
        sprites: [
          [16, 0, 'GGGGGG', 'GGGGGG', 'GGGGGG', 'GGGGGG', 'NN..NN'],
          [16, 1, ['W', 'W.W', 'W.W.W', 'WWWWW'][frame % 4] ?? ''],
          [16, 3, ['', '', 'WW', 'WW.WW'][frame % 4] ?? ''],
        ],
      }
    case 'magnifier':
      return {
        rows: own,
        sprites: isEven
          ? [[18, 0, 'SSSS', 'SWWS'], [16, 2, 'PPNN']]
          : [[16, 0, 'SSSS', 'SWWS'], [16, 2, 'NN']],
      }
    case 'news':
      return {
        rows: own,
        sprites: [
          ...NO_ARMS,
          [4, 2, 'DDDDDDWWWW', 'WWWWWWWWWW', 'WWWWWWWWWW'],
          [4, 3, isEven ? '......D.D.' : '.......D.D'],
          [2, 3, 'PP'],
          [14, 3, 'PP'],
        ],
      }
    case 'telescope':
      return {
        rows: open,
        sprites: [
          isEven ? [14, 0, 'SSSSDDDD', 'SSSSDDDD'] : [14, 0, 'SSSSDD', 'SSSSDD'],
          ...(isEven ? [] : [[20, 0, '.Y', 'Y'] as const]),
        ],
      }
    case 'paint': {
      const strokes: readonly Sprite[] = [[18, 0, 'RR'], [20, 1, 'BB'], [18, 2, 'YY'], [20, 3, 'GG']]
      return {
        rows: open,
        sprites: [[18, 0, 'WWWW', 'WWWW', 'WWWW', 'WWWW', 'N..N'], ...strokes.slice(0, 1 + (frame % 4))],
      }
    }
    case 'broom':
      return {
        rows: open,
        sprites: isEven
          ? [[16, 0, 'N', 'N', 'PP', 'NN', 'YY', 'YY'], [20, 5, 'S']]
          : [[18, 0, 'N', 'N', 'NN', 'NN', 'YYYY', 'YYYY'], [16, 2, 'PP']],
      }
    case 'wand':
      return {
        rows: isEven ? open : [EYES_SHUT, ARMS_OUT, LEGS],
        sprites: [[16, 2, 'PP'], [18, 1, 'NN'], isEven ? [20, 0, 'YY', 'YY'] : [20, 0, 'Y.', '.Y', 'Y.', '.Y']],
      }
    case 'skate':
      return {
        rows: [EYES_OPEN, isEven ? ARMS_OUT : ' ▜█████▛▘', NO_LEGS],
        sprites: [[2, 4, 'NNNNNNNNNNNNNN', '..DD....DD'], isEven ? [0, 0, 'SS'] : [0, 1, 'SS', '..', 'SS']],
      }
    case 'jetpack':
      // Clouds go by on the way up.
      return {
        rows: [EYES_OPEN, ARMS_OUT, NO_LEGS],
        sprites: [
          isEven ? [4, 4, 'OOOO..OOOO', 'YYYY..YYYY'] : [4, 4, 'OOOO..OOOO'],
          isEven ? [18, 0, '.WW.', 'WWWW'] : [18, 3, 'WWWW'],
        ],
      }
    case 'treadmill':
      return {
        rows: [EYES_OPEN, ARMS_OUT, NO_LEGS],
        sprites: [
          isEven ? [4, 4, 'PP....PP'] : [6, 4, 'PP....PP'],
          [18, 2, 'DD', 'D', 'D'],
          [2, 5, 'DDDDDDDDDDDDDDDDDD'],
          isEven ? [0, 0, 'B'] : [1, 1, 'B'],
        ],
      }
    case 'bell':
      return {
        rows: open,
        sprites: isEven ? [[16, 0, '.YY.', 'YYYY', 'OOOO']] : [[18, 0, '.YY.', 'YYYY', 'OOOO'], [16, 2, 'PP']],
      }
    case 'hourglass':
      return {
        rows: isEven ? open : [EYES_SHUT, ARMS_OUT, LEGS],
        sprites: [[16, 2, 'PP'], isEven
          ? [18, 0, 'NNNN', 'YYYY', '.WW.', 'WWWW', 'NNNN']
          : [18, 0, 'NNNN', 'WWWW', '.YY.', 'YYYY', 'NNNN']],
      }
    case 'megaphone':
      return {
        rows: open,
        sprites: [
          [16, 1, 'RR', 'RR'],
          [18, 0, 'RR', 'RR', 'RR', 'RR'],
          isEven ? [20, 0, 'Y', '.', 'Y'] : [20, 0, '.Y', '.Y', '.Y', '.Y'],
        ],
      }
    case 'fireworks': {
      const ink = ['R', 'B', 'Y', 'K'][Math.floor(frame / 3) % 4] ?? 'R'
      const burst = ['R..R', '.RR.', '.RR.', 'R..R'].map(row => row.replaceAll('R', ink))
      return {
        rows: frame % 3 === 2 ? armsUp : open,
        sprites: [frame % 3 === 2 ? [18, 0, ...burst] : [18, frame % 3 === 0 ? 4 : 2, '.W', '.W']],
      }
    }
    case 'cake':
      return { rows: open, sprites: [[18, 0, isEven ? 'YY' : 'OO', 'WW'], [16, 2, 'KKKKKK', 'WWWWWW', 'SSSSSS']] }
    case 'cool':
      return { rows: own, sprites: [[4, 1, 'XXXXXXXXXX', 'XXXX..XXXX']] }
    case 'flag':
      return {
        rows: open,
        sprites: [isEven ? [16, 0, 'SBBBB', 'SBBBB', 'S', 'S', 'S'] : [16, 0, 'SBBB', 'SBBBBB', 'S', 'S', 'S']],
      }
    case 'firstaid':
      // A plaster on the forehead, the kit at hand.
      return {
        rows: [isEven ? EYES_OPEN : EYES_SHUT, ARMS_OUT, LEGS],
        sprites: [[8, 0, 'WW', 'WW'], [18, 1, 'SS'], [16, 2, 'WWBBWW', 'WWBBWW']],
      }
    case 'storm': {
      const drops = isEven ? ['B__B__', '__B__B', 'B__B__'] : ['__B__B', 'B__B__', '__B__B']
      return {
        rows: [EYES_SHUT, ARMS_OUT, LEGS],
        sprites: [
          [16, 0, '.SSSS.', 'SSSSSS'],
          frame % 4 === 3 ? [16, 2, '__YY__', '__Y___', '_YY___'] : [16, 2, ...drops],
        ],
      }
    }
    case 'ghost':
      return {
        rows: isEven ? open : armsUp,
        sprites: [[16, isEven ? 0 : 1, '_WWWWW', '_WXWXW', '_WWWWW', '_W_W_W']],
      }
    case 'flower': {
      const petals = isEven ? ['RRRR', 'RYYR'] : ['OOOO', 'OYYO']
      return { rows: open, sprites: [[18, 0, ...petals, '.GG.', '.GG.'], [16, 2, 'PP']] }
    }
    case 'wink':
      return isEven
        ? { rows: [' ▐▛████▌ ', ARMS_OUT, LEGS], sprites: [[18, 0, '.Y', 'Y.Y', '.Y']] }
        : { rows: open, sprites: [] }
    case 'spin':
      // Front, side, back, side.
      return {
        rows: [
          [EYES_OPEN, ' ▐████▜▌ ', EYES_SHUT, ' ▐▛████▌ '][frame % 4] ?? EYES_OPEN,
          isEven ? ARMS_OUT : ' ▜█████▛ ',
          isEven ? LEGS : '   ▘▘▝▝  ',
        ],
        sprites: [],
      }
    case 'boxing':
      return {
        rows: [isEven ? EYES_OPEN : EYES_SHUT, ARMS_OUT, LEGS],
        sprites: isEven
          ? [[0, 2, 'BB', 'BB'], [16, 1, '..BBBB', 'PPBBBB', '..BBBB']]
          : [[0, 1, 'BB', 'BB', 'BB'], [16, 2, 'BB', 'BB']],
      }
    case 'tableflip':
      return frame % 4 < 2
        ? { rows: open, sprites: [[16, 2, 'NNNNNN', 'N....N', 'N....N']] }
        : { rows: armsUp, sprites: [isEven ? [18, 0, 'N..N', 'NNNN'] : [18, 1, 'NN', '.NN', '..NN']] }
  }
}

function paint(pose: Pose, act: Act | null, frame: number): Pixels {
  const { rows, sprites } = act === null ? { rows: drawPet(pose, frame), sprites: [] } : stage(pose, act, frame)
  const width = (act === null ? 9 : ACT_WIDTH) * 2
  const pixels: Pixels = Array.from({ length: 6 }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const bits = QUARTERS[[...(rows[y >> 1] ?? '')][x >> 1] ?? ' '] ?? 0
      return (bits >> ((y % 2) * 2 + (x % 2))) & 1 ? POSE_COLOR[pose] : null
    }),
  )
  for (const [left, top, ...lines] of sprites)
    lines.forEach((line, dy) => [...line].forEach((letter, dx) => {
      const row = pixels[top + dy]
      if (letter === '.' || !row || left + dx >= width) return
      row[left + dx] = letter === '_' ? null : letter === 'P' ? POSE_COLOR[pose] : PAINT[letter] ?? null
    }))
  return pixels
}

/** The three terminal rows of an act, neighbours of the same colors joined. */
export function drawAct(pose: Pose, act: Act, frame: number): Piece[][] {
  const pixels = paint(pose, act, frame)
  return [0, 2, 4].map(y => {
    const pieces: Piece[] = []
    for (let x = 0; x < ACT_WIDTH * 2; x += 2) {
      const four = [pixels[y]?.[x], pixels[y]?.[x + 1], pixels[y + 1]?.[x], pixels[y + 1]?.[x + 1]]
      const [color, second] = [...new Set(four.filter(each => each != null))] as string[]
      const mask = four.reduce((sum, each, bit) => sum + (each != null && each === color ? 1 << bit : 0), 0)
      const cell = BLOCKS[mask] ?? ' '
      const last = pieces[pieces.length - 1]
      if (last && last.color === color && last.back === second) last.cells += cell
      else pieces.push({ cells: cell, color, back: second })
    }
    return pieces
  })
}

/** Whether a terminal can show an act as painted: two colors a cell, nothing being one. */
export function isDrawable(pose: Pose, act: Act, frame: number): boolean {
  const pixels = paint(pose, act, frame)
  for (let y = 0; y < 6; y += 2)
    for (let x = 0; x < ACT_WIDTH * 2; x += 2)
      if (new Set([pixels[y]?.[x], pixels[y]?.[x + 1], pixels[y + 1]?.[x], pixels[y + 1]?.[x + 1]]).size > 2) return false
  return true
}

// Which quarters of its cell a block character fills:
// 1 upper left, 2 upper right, 4 lower left, 8 lower right.
const QUARTERS: Record<string, number> = {
  ' ': 0, '█': 15, '▌': 5, '▐': 10, '▘': 1, '▝': 2, '▖': 4, '▗': 8,
  '▛': 7, '▜': 11, '▙': 13, '▟': 14, '▀': 3, '▄': 12, '▚': 9, '▞': 6,
}
const BLOCKS = Object.fromEntries(Object.entries(QUARTERS).map(([block, bits]) => [bits, block]))

const SCALE = 4
const PET_UNITS = 18
const ACT_UNITS = ACT_WIDTH * 2

/**
 * The pet as one picture. As text, the app's line spacing would cut it into
 * strips. A quarter cell is one unit wide and two high, as in a terminal.
 */
export function petSvg(pose: Pose, frame: number, hasHat: boolean, act: Act | null = null): string {
  const top = hasHat ? 4 : 0
  const width = act === null ? PET_UNITS : ACT_UNITS
  const rects: string[] = []
  const rect = (x: number, y: number, w: number, h: number, fill: string) =>
    rects.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`)

  const pixels = paint(pose, act, frame)
  // The pet first, then what it holds.
  const colors = new Set([POSE_COLOR[pose], ...pixels.flat()])
  for (const color of colors) {
    if (color === null) continue
    pixels.forEach((row, y) => {
      // Neighbours join into one rect, so no seam shows between them.
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== color) continue
        const from = x
        while (row[x + 1] === color) x++
        rect(from, top + y * 2, x - from + 1, 2, color)
      }
    })
  }
  if (hasHat) {
    rect(7, 0, 6, 1, '#d7262b')
    rect(5, 1, 9, 2, '#d7262b')
    rect(3, 3, 12, 1, '#f2f2f2')
    rect(13, frame % 2, 2, 2, '#f2f2f2')
  }

  const height = top + 12
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * SCALE}" height="${height * SCALE}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${rects.join('')}</svg>`
}

// The company's round icon, traced from offspringdigital.com's 192px one.
const LOGO_SIZE = 32
export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${LOGO_SIZE}" height="${LOGO_SIZE}" viewBox="0 0 192 192"><circle cx="96" cy="96" r="96" fill="#000"/><path d="M69.7 39.7H146.7L116.7 75.7L146.7 111L116.7 147H39.7L69.7 111L39.7 75.7Z" fill="none" stroke="#fff" stroke-width="7.5" stroke-linejoin="round"/></svg>`

/** The same icon for a terminal, which draws no SVG: its outline in braille dots. */
export const LOGO_ROWS = ['⢀⡠⠋⠉⠉⠉⣉⠏', '⠪⡀⠀⠀⠀⠘⡄⠀', '⠀⠘⡄⠀⠀⠀⠈⡢', '⣰⣉⣀⣀⣀⣠⠊⠁'] as const

/** The speech bubble's tail, pointing left at the pet. */
const tailSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="12" viewBox="0 0 8 12"><path d="M8 0V12L0 6Z" fill="${color}"/></svg>`

const SNOW_HEIGHT = 110

const snowByWidth = new Map<number, string>()

/**
 * Falling snow behind the band, moved by CSS inside the picture: the markup
 * stays the same between frames, so the pet's redraws never restart it. Each
 * flake rests at a place of its own, for where the animation is held still.
 */
export function snowSvg(width: number): string {
  const kept = snowByWidth.get(width)
  if (kept) return kept

  const flakes: string[] = []
  const total = Math.min(60, Math.max(8, Math.round(width / 28)))
  // Golden-ratio steps scatter the flakes evenly without a random number.
  const spread = (index: number, step: number) => (index * step) % 1
  for (let index = 0; index < total; index++) {
    const x = Math.round(((index + spread(index, 0.618)) / total) * width)
    const y = Math.round(spread(index + 1, 0.618) * SNOW_HEIGHT)
    const seconds = (7 + spread(index, 0.382) * 7).toFixed(1)
    const delay = (-spread(index, 0.755) * 14).toFixed(1)
    const opacity = (0.35 + spread(index, 0.451) * 0.4).toFixed(2)
    const shape =
      index % 3 === 0
        ? '<path d="M0-4V4M-3.5-2L3.5 2M-3.5 2L3.5-2" stroke="#a9cdee" stroke-width="1" stroke-linecap="round"/>'
        : `<circle r="${index % 3 === 1 ? 1.2 : 1.8}" fill="#a9cdee"/>`
    flakes.push(
      `<g transform="translate(${x} ${y})" opacity="${opacity}"><g class="f" style="--a:${-y - 6}px;--b:${SNOW_HEIGHT - y + 6}px;animation-duration:${seconds}s;animation-delay:${delay}s">${shape}</g></g>`,
    )
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${SNOW_HEIGHT}" viewBox="0 0 ${width} ${SNOW_HEIGHT}"><style>.f{animation:fall 10s linear infinite}@keyframes fall{from{transform:translate(0,var(--a))}50%{transform:translate(5px,calc((var(--a) + var(--b)) / 2))}to{transform:translate(0,var(--b))}}@media (prefers-reduced-motion:reduce){.f{animation:none}}</style>${flakes.join('')}</svg>`
  snowByWidth.set(width, svg)
  return svg
}

/** `claude-opus-5-6[1m]` reads `Opus 5.6`; an unknown spelling is kept. */
export function modelName(id: string): string {
  const match = /(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2}))?(?!\d)/i.exec(id)
  if (!match) return id
  const [, family = '', major = '', minor] = match
  const name = family.charAt(0).toUpperCase() + family.slice(1).toLowerCase()
  return `${name} ${major}${minor ? `.${minor}` : ''}`
}

export function timeLeft(until: number, now: number): string {
  const minutes = Math.floor((until - now) / 60_000)
  if (minutes < 1) return until > now ? '<1m' : 'now'
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  if (days > 0) return `${days}d ${hours % 24}h`
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

const cacheText = (cache: NonNullable<Stats['cache']>, now: number) =>
  !cache.isWarm ? 'cache cold'
  : cache.expiresAt === null ? 'cache warm'
  : `cache warm ${timeLeft(cache.expiresAt, now)}`

// Middling tones, to read on a dark and a light background alike.
const COST_COLOR = '#d7963c'
const TOKEN_COLOR = { in: '#5f9df7', cr: '#5fb878', cw: '#d9b13b', out: '#e07ab0' }

const levelColor = (percent: number) =>
  percent >= 80 ? '#e5534b' : percent >= 50 ? '#e0963c' : '#5fb878'

const count = (tokens: number) =>
  tokens < 1000 ? `${tokens}` : `${Math.round(tokens / 1000)}k`

async function git($: EngineInterface, cwd: string, args: string[]) {
  try {
    const run = await $.process.run(['git', '--no-optional-locks', ...args], {
      cwd,
      timeoutMs: 5000,
    })
    return run.exitCode === 0 ? run.stdout.trim() : null
  } catch {
    return null
  }
}

// What the session is doing, as the events below leave it.
let status: 'busy' | 'waiting' | 'idle' = 'idle'
let activity: Pose = 'thinking'
let ended: { pose: 'done' | 'error'; at: number } | null = null
let poked: { count: number; at: number } | null = null
let effort: string | null = null
let isStarted = false
let isMeasuring = false
let said: Said | null = null
let performed: Performed | null = null
// Sessions side by side do not move in step.
const firstFrame = Math.floor(Math.random() * 12)
let request: Stats['request'] = null
let contextPercent = 0

function poseAt(now: number): Pose {
  if (poked && now - poked.at < POKE_MS) return poked.count >= POKES_TO_ANNOY ? 'grumpy' : 'poked'
  if (status === 'waiting') return 'waiting'
  if (ended?.pose === 'error') return 'error'
  if (ended && now - ended.at < DONE_MS) return 'done'
  return status === 'busy' ? activity : 'idle'
}

async function animate($: EngineInterface) {
  const now = await $.clock.now()
  const pose = poseAt(now)
  const isNoel = new Date(now).getMonth() === 11
  performed = perform(performed, pose, now, isNoel)
  const { act } = performed
  said = speak(said, pose, now, isNoel, contextPercent, act)
  const { line } = said
  await update($, pet, () => ({
    pose,
    act,
    frame: Math.floor(now / FRAME_MS) + firstFrame,
    now,
    isNoel,
    line,
  }))
}

/** A click on the pet: it answers at once, each time with other words and another act. */
async function poke($: EngineInterface) {
  const at = await $.clock.now()
  poked = { count: poked && at - poked.at < POKE_GAP_MS ? poked.count + 1 : 1, at }
  if (said) said = { ...said, at: -Infinity }
  if (performed) performed = { ...performed, at: -Infinity }
  await animate($)
}

async function measure($: EngineInterface) {
  if (isMeasuring) return
  isMeasuring = true
  try {
    const cwd = await $.session.cwd()
    const [usage, model, branch, porcelain, diff] = await Promise.all([
      $.session.usage(),
      $.session.model(),
      git($, cwd, ['symbolic-ref', '--short', 'HEAD']),
      git($, cwd, ['status', '--porcelain']),
      git($, cwd, ['diff', 'HEAD', '--shortstat']),
    ])
    const limit = (kind: string): Limit | null => {
      const found = usage.rateLimits.find(each => each.kind === kind)
      if (!found) return null
      const at = found.resetsAt ? Date.parse(found.resetsAt) : NaN
      return { percent: found.percentUsed, resetsAt: Number.isNaN(at) ? null : at }
    }
    const cache = usage.promptCache
    const fresh: Stats = {
      model: modelName(model),
      effort,
      folder: cwd.split('/').pop() || cwd,
      branch,
      isDirty: !!porcelain,
      added: Number(/(\d+) insertion/.exec(diff ?? '')?.[1] ?? 0),
      removed: Number(/(\d+) deletion/.exec(diff ?? '')?.[1] ?? 0),
      tokens: usage.context.tokens ?? 0,
      window: usage.context.window,
      percent: usage.context.percent ?? null,
      usd: usage.cost?.usd ?? null,
      cache: cache
        ? { isWarm: cache.isWarm, expiresAt: cache.expiresAt ?? null }
        : null,
      session: limit('five_hour'),
      week: limit('seven_day'),
      request,
    }
    contextPercent = fresh.percent ?? 0
    await update($, stats, () => fresh)
  } finally {
    isMeasuring = false
  }
}

// Timers start with the first drawing, so a session that shows no band pays nothing.
function start($: EngineInterface) {
  if (isStarted) return
  isStarted = true
  $.clock.every(FRAME_MS, () => void animate($).catch(() => {}))
  $.clock.every(STATS_MS, () => void measure($).catch(() => {}))
  $.clock.after(0, () => {
    void animate($).catch(() => {})
    void measure($).catch(() => {})
  })
}

export const register: Register = (on, options) => {
  // How much a terminal shows: `full`, `pet` (beside a statusline of one's own)
  // or `off`. The desktop app always shows it all.
  const terminal = options.terminal ?? 'full'

  on('session.state', ($, e, next) => {
    status = e.status
    return next(e)
  })

  on('turn.start', ($, e, next) => {
    if (!e.agentId) {
      ended = null
      activity = 'thinking'
    }
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (!e.agentId) effort = e.effort === undefined ? null : String(e.effort)
    const response = yield* next(e)
    if (!e.agentId && response.usage) {
      const { usage } = response
      request = {
        input: usage.input_tokens ?? 0,
        read: usage.cache_read_input_tokens ?? 0,
        write: usage.cache_creation_input_tokens ?? 0,
        output: usage.output_tokens ?? 0,
      }
    }
    return response
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId) return next(e)
    activity = TOOL_POSE[e.tool] ?? 'running'
    try {
      return await next(e)
    } finally {
      activity = 'thinking'
    }
  })

  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) {
      const at = await $.clock.now()
      ended =
        e.reason === 'answer' ? { pose: 'done', at }
        : e.reason === 'aborted' ? null
        : { pose: 'error', at }
      activity = 'thinking'
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (isStarted) await measure($).catch(() => {})
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    if (e.surface === 'terminal') {
      if (terminal === 'off' || e.props.maxRows < 4) return next(e)
    } else if (e.surface !== 'desktop') {
      return next(e)
    }

    start($)
    const { pose, act: performing, frame, now, isNoel, line } = await read($, pet)
    const info = await read($, stats)
    const isEven = frame % 2 === 0
    // A narrow band has no room for what the pet holds.
    const act = e.props.bodyColumns >= 70 ? performing : null
    const lights = isEven
      ? ['#e5534b', '#5fb878', '#e0b83c']
      : ['#e0b83c', '#e5534b', '#5fb878']

    if (e.surface === 'terminal') {
      const { Box, Button, Text } = $.ui.resolve(e)
      const color = POSE_COLOR[pose]
      const isWide = e.props.bodyColumns >= 100

      const bar = (percent: number) => {
        const filled = Math.min(10, Math.max(0, Math.round(percent / 10)))
        return (
          <Box flexShrink={0}>
            <Text color={levelColor(percent)}>{'█'.repeat(filled)}</Text>
            <Text dimColor>{'░'.repeat(10 - filled)}</Text>
          </Box>
        )
      }

      const limitRow = (label: string, limit: Limit) => (
        <Box gap={1} flexShrink={0}>
          <Text dimColor>{label}</Text>
          {isWide && bar(limit.percent)}
          <Text color={levelColor(limit.percent)}>{`${Math.round(limit.percent)}%`}</Text>
          {limit.resetsAt !== null && (
            <Text dimColor>{`↻ ${timeLeft(limit.resetsAt, now)}`}</Text>
          )}
        </Box>
      )

      const twinkle = lights.map(each => <Text color={each}>•</Text>)

      return (
        <Box alignItems="flex-end" gap={1}>
          <Box flexShrink={0}>
            <Button key="pet" label="Claude pet" plain onPress={() => poke($)}>
              <Box flexDirection="column" flexShrink={0} width={act === null ? 9 : ACT_WIDTH}>
                {isNoel && (
                  <Box>
                    <Text color="#e8e8e8">{' ▗▄'}</Text>
                    <Text color="#e8e8e8" backgroundColor="#d70000">{'▄▄▄▄'}</Text>
                    <Text color="#e8e8e8">{isEven ? '▌ ' : '▖ '}</Text>
                  </Box>
                )}
                {act === null
                  ? drawPet(pose, frame).map(row => <Text color={color}>{row}</Text>)
                  : drawAct(pose, act, frame).map(pieces => (
                      <Box>
                        {pieces.map(({ cells, color: ink, back }) => (
                          <Text color={ink} backgroundColor={back}>{cells}</Text>
                        ))}
                      </Box>
                    ))}
              </Box>
            </Button>
          </Box>

          <Box flexDirection="column" flexGrow={1} flexShrink={1}>
            <Box height={1} gap={2}>
              {!!line && (
                <Box flexShrink={0}>
                  <Text color={color}>◄</Text>
                  <Text color="#1c1c1c" backgroundColor={color}>{` ${line} `}</Text>
                </Box>
              )}
              {isNoel && isWide && (
                <Box gap={1} flexShrink={0}>
                  <Box>{twinkle}</Box>
                  <Text bold color="#e5534b">Merry Noel</Text>
                  <Box>{twinkle}</Box>
                </Box>
              )}
              <Box flexGrow={1} />
              {isWide && <Text bold wrap="truncate-end">Offspring Digital</Text>}
            </Box>

            {terminal === 'full' && info !== null ? (
              <Box height={1} gap={2}>
                <Box flexShrink={0}>
                  <Text bold>{info.effort ? `${info.model} · ${info.effort}` : info.model}</Text>
                </Box>
                {isWide && <Box flexShrink={0}><Text dimColor>{info.folder}</Text></Box>}
                {info.branch !== null && (
                  <Text wrap="truncate-end">{info.isDirty ? `✗ ${info.branch}` : info.branch}</Text>
                )}
                {info.added > 0 && <Box flexShrink={0}><Text color="#5fb878">{`+${info.added}`}</Text></Box>}
                {info.removed > 0 && <Box flexShrink={0}><Text color="#e5534b">{`-${info.removed}`}</Text></Box>}
              </Box>
            ) : <Text> </Text>}

            {terminal === 'full' && info !== null ? (
              <Box height={1} gap={2}>
                <Box gap={1} flexShrink={0}>
                  <Text dimColor>Context</Text>
                  {bar(info.percent ?? 0)}
                  <Text>
                    {info.percent === null
                      ? '--'
                      : `${info.percent}% ${count(info.tokens)}/${count(info.window)}`}
                  </Text>
                </Box>
                {info.usd !== null && <Text color={COST_COLOR} wrap="truncate-end">{`$${info.usd.toFixed(2)} est.`}</Text>}
                {info.cache !== null && (
                  <Text color={info.cache.isWarm ? '#5fb878' : '#e5534b'} wrap="truncate-end">
                    {cacheText(info.cache, now)}
                  </Text>
                )}
                {info.request !== null && e.props.bodyColumns >= 125 && (
                  <Box gap={2} flexShrink={0}>
                    {([
                      ['in', info.request.input],
                      ['cr', info.request.read],
                      ['cw', info.request.write],
                      ['out', info.request.output],
                    ] as const).map(([label, tokens]) => (
                      <Box gap={1}>
                        <Text dimColor>{label}</Text>
                        <Text color={TOKEN_COLOR[label]}>{count(tokens)}</Text>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            ) : <Text> </Text>}

            {terminal === 'full' && info !== null && (info.session !== null || info.week !== null) ? (
              <Box height={1} gap={2}>
                {info.session !== null && limitRow('Session', info.session)}
                {info.week !== null && limitRow('Weekly', info.week)}
              </Box>
            ) : <Text> </Text>}
          </Box>

          {e.props.bodyColumns >= 70 && (
            <Box flexDirection="column" flexShrink={0} width={8}>
              {LOGO_ROWS.map(row => <Text bold>{row}</Text>)}
            </Box>
          )}
        </Box>
      )
    }

    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    // About eight pixels a cell, in steps so a resize seldom redraws the snow.
    const snowWidth = Math.min(2400, Math.ceil((e.props.bodyColumns * 8) / 200) * 200)
    const hasHat = isNoel && e.props.maxRows >= 4

    const bar = (percent: number) => (
      <Box width={12} height={0.3} backgroundColor="promptBorder">
        <Box
          width={`${Math.min(100, Math.max(0, Math.round(percent)))}%`}
          height={0.3}
          backgroundColor={levelColor(percent)}
        />
      </Box>
    )

    const limitRow = (label: string, limit: Limit) => (
      <Box alignItems="center" gap="sm">
        <Text dimColor>{label}</Text>
        {bar(limit.percent)}
        <Text tabular color={levelColor(limit.percent)}>{`${Math.round(limit.percent)}%`}</Text>
        {limit.resetsAt !== null && (
          <Text dimColor tabular>{`↻ ${timeLeft(limit.resetsAt, now)}`}</Text>
        )}
      </Box>
    )

    return (
      <Box position="relative" alignItems="center" gap="lg" width="100%">
        {isNoel && (
          <Box position="absolute" top={0} bottom={0} left={0} right={0} overflow="hidden">
            <Svg
              source={snowSvg(snowWidth)}
              alt="Falling snow"
              width={snowWidth}
              height={SNOW_HEIGHT}
            />
          </Box>
        )}
        {/* Positioned, so that the snow neither covers it nor takes its clicks. */}
        <Box flexShrink={0} position="relative">
          <Button key="pet" label="Claude pet" plain onPress={() => poke($)}>
            <Box>
              <Svg
                source={petSvg(pose, frame, hasHat, act)}
                alt={`Claude pet, ${pose}`}
                width={(act === null ? PET_UNITS : ACT_UNITS) * SCALE}
                height={(hasHat ? 16 : 12) * SCALE}
              />
            </Box>
          </Button>
        </Box>

        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Box alignItems="center" gap="md">
            {!!line && (
              <Box alignItems="center" flexShrink={1}>
                <Svg source={tailSvg(POSE_COLOR[pose])} alt="" width={8} height={12} />
                <Box
                  borderStyle="round"
                  borderColor={POSE_COLOR[pose]}
                  backgroundColor={POSE_COLOR[pose]}
                  paddingX="sm"
                  flexShrink={1}
                >
                  <Text color="#1c1c1c" weight="medium" wrap="truncate-end">{line}</Text>
                </Box>
              </Box>
            )}
            {hasHat && (
              <Box gap="sm" flexShrink={0}>
                <Box>{lights.map(color => <Text color={color}>•</Text>)}</Box>
                <Text bold color="#e5534b">Merry Noel</Text>
                <Box>{lights.map(color => <Text color={color}>•</Text>)}</Box>
              </Box>
            )}
          </Box>
          {info === null && <Text dimColor>Loading…</Text>}
          {info !== null && (
            <Box gap="md">
              <Text bold>{info.effort ? `${info.model} · ${info.effort}` : info.model}</Text>
              <Text dimColor>{info.folder}</Text>
              {info.branch !== null && (
                <Text wrap="truncate-end">{info.isDirty ? `${info.branch} ✗` : info.branch}</Text>
              )}
              {info.added > 0 && <Text tabular color="#5fb878">{`+${info.added}`}</Text>}
              {info.removed > 0 && <Text tabular color="#e5534b">{`-${info.removed}`}</Text>}
            </Box>
          )}
          {info !== null && (
            <Box alignItems="center" gap="md">
              <Box alignItems="center" gap="sm">
                <Text dimColor>Context</Text>
                {bar(info.percent ?? 0)}
                <Text tabular>
                  {info.percent === null
                    ? '--'
                    : `${info.percent}% ${count(info.tokens)}/${count(info.window)}`}
                </Text>
              </Box>
              {info.usd !== null && <Text color={COST_COLOR} tabular>{`$${info.usd.toFixed(2)} est.`}</Text>}
              {info.cache !== null && (
                <Text color={info.cache.isWarm ? '#5fb878' : '#e5534b'}>
                  {cacheText(info.cache, now)}
                </Text>
              )}
            </Box>
          )}
          {info !== null && (info.session !== null || info.week !== null) && (
            <Box alignItems="center" gap="md">
              {info.session !== null && limitRow('Session', info.session)}
              {info.week !== null && limitRow('Weekly', info.week)}
            </Box>
          )}
        </Box>

        <Box flexShrink={0} alignItems="center" gap="sm">
          <Svg source={LOGO_SVG} alt="Offspring Digital logo" width={LOGO_SIZE} height={LOGO_SIZE} />
          {/* A narrow band keeps the figures and the logo, and drops the name. */}
          {e.props.bodyColumns >= 100 && <Text weight="semibold">Offspring Digital</Text>}
        </Box>
      </Box>
    )
  })
}
