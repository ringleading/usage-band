import { expect, mock, test } from 'claude-code/testing'
import type { RenderPropsOf } from 'claude-code'

import { cells, remaining } from '../hooks/register'

const NOW = Date.parse('2026-10-02T02:00:00Z')
const props = { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 120 } as unknown as RenderPropsOf['AbovePrompt']

test('formats countdowns and bar cells', async () => {
  expect(remaining(27 * 60_000)).toBe('27m')
  expect(remaining((4 * 24 + 18) * 3600_000)).toBe('4d18h')
  expect(cells(55, 0.9)).toEqual({ filled: 7, marker: 10 })
  expect(cells(7, null).marker).toBe(-1)
})

test('draws ctx, 5h and 7d from a measurement', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('session.measure', ($, e) => ({ changed: e.changed }))
  await $.session.measure({
    context: { tokens: 70_000, window: 1_000_000, percent: 7 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 55, resetsAt: new Date(NOW + 27 * 60_000).toISOString() },
      { kind: 'seven_day', percentUsed: 10.4, resetsAt: new Date(NOW + (4 * 24 + 18) * 3600_000).toISOString() },
    ],
    changed: ['context', 'rateLimits'],
  })
  const ui = await $.ui.mount({ plugin: 'usage-band', surface: 'terminal', component: 'AbovePrompt', props })
  expect(await ui.find({ type: 'Text', text: '7%' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^55% 27m \(\d\d:\d\d\)$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '10% 4d18h' })).toBeDefined()
  await ui.unmount()
})

test('draws nothing outside the CLI', async ($, on) => {
  mock.clock(on, { now: NOW })
  // Stands in for the engine's own AbovePrompt.
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  on('session.measure', ($, e) => ({ changed: e.changed }))
  await $.session.measure({
    context: { tokens: 70_000, window: 1_000_000, percent: 7 },
    rateLimits: [],
    changed: ['context', 'rateLimits'],
  })
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ plugin: 'usage-band', surface, component: 'AbovePrompt', props })
    expect(await ui.find({ type: 'Text', text: 'engine' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'ctx' })).toBeUndefined()
    await ui.unmount()
  }
})
