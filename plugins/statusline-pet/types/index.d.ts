export type Pose =
  | 'idle' | 'thinking' | 'reading' | 'editing'
  | 'running' | 'waiting' | 'done' | 'error'
  /** Clicked, and clicked too often. */
  | 'poked' | 'grumpy'

/** What the pet is up to within a pose; most have something in its hands. */
export type Act =
  | 'sleep' | 'coffee' | 'dance' | 'juggle' | 'handstand' | 'fishing'
  | 'duck' | 'bulb' | 'book' | 'laptop' | 'hammer' | 'chase' | 'sign'
  | 'confetti' | 'trophy' | 'fire'
  | 'love' | 'tickle' | 'jump' | 'dizzy' | 'steam'
  | 'guitar' | 'balloon' | 'lift' | 'game' | 'yoga' | 'pizza'
  | 'cook' | 'crystal' | 'board' | 'magnifier' | 'news' | 'telescope'
  | 'paint' | 'broom' | 'wand' | 'skate' | 'jetpack' | 'treadmill'
  | 'bell' | 'hourglass' | 'megaphone'
  | 'fireworks' | 'cake' | 'cool' | 'flag' | 'firstaid' | 'storm' | 'ghost'
  | 'flower' | 'wink' | 'spin' | 'boxing' | 'tableflip'
  /** In December. */
  | 'gift' | 'tree' | 'snowman' | 'cane'

export type Pet = {
  pose: Pose
  act: Act
  frame: number
  now: number
  isNoel: boolean
  /** What the pet is saying; empty before its first words. */
  line: string
}

export type Limit = { percent: number; resetsAt: number | null }

export type Stats = {
  model: string
  effort: string | null
  folder: string
  branch: string | null
  isDirty: boolean
  added: number
  removed: number
  tokens: number
  window: number
  percent: number | null
  usd: number | null
  cache: { isWarm: boolean; expiresAt: number | null } | null
  session: Limit | null
  week: Limit | null
  /** Tokens of the latest model request: fresh, cache read, cache written, out. */
  request: { input: number; read: number; write: number; output: number } | null
}

declare module 'claude-code' {
  interface PluginState {
    'statusline-pet': { pet: Pet; stats: Stats | null }
  }
}
