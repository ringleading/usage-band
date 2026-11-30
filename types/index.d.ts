export type Limit = { percentUsed: number; resetsAt?: string }

export type Usage = {
  contextPercent: number | null
  fiveHour: Limit | null
  sevenDay: Limit | null
}

declare module 'claude-code' {
  interface PluginState {
    'usage-band': { usage: Usage | null; now: number; isHidden: boolean }
  }
}
