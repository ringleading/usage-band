import { atom, read, update } from 'claude-code'
import type { Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { Limit, Usage } from '../types'

const usage = atom({ plugin: 'usage-band', key: 'usage' } as const, null)
const now = atom({ plugin: 'usage-band', key: 'now' } as const, 0)
const isHidden = atom({ plugin: 'usage-band', key: 'isHidden' } as const, false)

const BAR = 12
const FIVE_HOURS = 5 * 3600_000
const SEVEN_DAYS = 7 * 24 * 3600_000

const toUsage = (context: SessionContextUsage, limits: SessionRateLimit[]): Usage => {
  const pick = (kind: string): Limit | null => {
    const l = limits.find(x => x.kind === kind)
    return l ? { percentUsed: l.percentUsed, resetsAt: l.resetsAt } : null
  }
  return {
    contextPercent: context.percent ?? null,
    fiveHour: pick('five_hour'),
    sevenDay: pick('seven_day'),
  }
}

const tone = (pct: number) => (pct >= 90 ? 'red' : pct >= 70 ? 'yellow' : 'green')

export const remaining = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60_000))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  if (d > 0) return `${d}d${h}h`
  if (h > 0) return `${h}h${m % 60}m`
  return `${m}m`
}

const clockTime = (ms: number) => {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Cells: filled count, plus the cell index where the window's elapsed time sits (or -1). */
export const cells = (pct: number, elapsed: number | null) => ({
  filled: Math.round((Math.min(100, Math.max(0, pct)) / 100) * BAR),
  marker: elapsed === null ? -1 : Math.min(BAR - 1, Math.max(0, Math.floor(elapsed * BAR))),
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const u = await $.session.usage()
    await update($, usage, () => toUsage(u.context, u.rateLimits))
    const t = await $.clock.now()
    await update($, now, () => t)
    // Keep the countdowns moving between measurements.
    $.clock.every(30_000, () => {
      void $.clock.now().then(t => update($, now, () => t))
    })
    $.command.register({ name: 'usage-band', description: 'Toggle the context/usage bars above the prompt' })
    return result
  })

  on('session.measure', async ($, e, next) => {
    await update($, usage, () => toUsage(e.context, e.rateLimits))
    const t = await $.clock.now()
    await update($, now, () => t)
    return next(e)
  })

  on('command.run', { command: 'usage-band' }, async ($, e, next) => {
    const hidden = await update($, isHidden, h => !h)
    return { text: hidden ? 'Usage bars hidden.' : 'Usage bars shown.' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const u = await read($, usage)
    // CLI only: the desktop, IDE and mobile surfaces draw nothing.
    if (e.surface !== 'terminal' || e.props.hasSurvey || u === null || (await read($, isHidden))) {
      return next(e)
    }
    const t = (await read($, now)) || (await $.clock.now())
    const { Box, Text } = $.ui.resolve(e)

    const bar = (key: string, pct: number, elapsed: number | null) => {
      const { filled, marker } = cells(pct, elapsed)
      const segs = []
      for (let i = 0; i < BAR; i++) {
        if (i === marker) segs.push(<Text key={`${key}${i}`} color="blue">│</Text>)
        else if (i < filled) segs.push(<Text key={`${key}${i}`} color={tone(pct)}>━</Text>)
        else segs.push(<Text key={`${key}${i}`} dimColor>━</Text>)
      }
      return segs
    }

    const window = (key: string, label: string, l: Limit | null, span: number, showClock: boolean) => {
      if (l === null) return null
      const resets = l.resetsAt ? Date.parse(l.resetsAt) : NaN
      const hasReset = !Number.isNaN(resets)
      const left = hasReset ? resets - t : 0
      const elapsed = hasReset ? 1 - left / span : null
      const pct = Math.round(l.percentUsed)
      const when = hasReset ? ` ${remaining(left)}${showClock ? ` (${clockTime(resets)})` : ''}` : ''
      return (
        <Box key={key} gap={1}>
          <Text>{label}</Text>
          <Box>{bar(key, pct, elapsed)}</Box>
          <Text color={tone(pct)}>{`${pct}%${when}`}</Text>
        </Box>
      )
    }

    const ctx = u.contextPercent ?? 0
    return (
      <Box gap={3} flexWrap="wrap">
        <Box key="ctx" gap={1}>
          <Text>ctx</Text>
          <Box>{bar('c', ctx, null)}</Box>
          <Text color={tone(ctx)}>{`${ctx}%`}</Text>
        </Box>
        {window('5h', '5h', u.fiveHour, FIVE_HOURS, true)}
        {window('7d', '7d', u.sevenDay, SEVEN_DAYS, false)}
      </Box>
    )
  })
}
