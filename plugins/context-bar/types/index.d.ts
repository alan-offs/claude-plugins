export type CtxSegment = {
  label: string
  tokens: number
  color: string
  kind: 'used' | 'free' | 'buffer'
}

export type CtxLimit = { label: string; percent: number; resetsAt?: string }

export type CtxSnapshot = {
  used: number
  max: number
  percent: number
  compactAt?: number
  segments: CtxSegment[]
  takenAt: number
}

declare module 'claude-code' {
  interface PluginState {
    'context-bar': { snapshot: CtxSnapshot | null; isHidden: boolean; limits: CtxLimit[] }
  }
}
