import { describe, expect, it } from 'vitest'
import { levelGauge } from './level'

const items = (level: 'A1' | 'A2', mastered: number, total: number) =>
  Array.from({ length: total }, (_, i) => ({ level, mastered: i < mastered }))
const stages = (doneUpTo: number) => Array.from({ length: 10 }, (_, i) => ({ order: i + 1, done: i + 1 <= doneUpTo }))

describe('levelGauge', () => {
  it('part des items maîtrisés par niveau, 0 sans item', () => {
    const gauge = levelGauge([...items('A1', 3, 10), ...items('A2', 1, 4)], stages(0))
    expect(gauge.A1.ratio).toBeCloseTo(0.3)
    expect(gauge.A2.ratio).toBeCloseTo(0.25)
    expect(levelGauge([], stages(0)).A1).toEqual({ ratio: 0, reached: false })
  })

  it('niveau atteint : 80 % maîtrisés et scènes des étapes correspondantes réussies', () => {
    expect(levelGauge(items('A1', 8, 10), stages(5)).A1.reached).toBe(true)
    expect(levelGauge(items('A1', 7, 10), stages(5)).A1.reached).toBe(false)
    expect(levelGauge(items('A1', 10, 10), stages(4)).A1.reached).toBe(false)
    expect(levelGauge(items('A2', 10, 10), stages(9)).A2.reached).toBe(false)
    expect(levelGauge(items('A2', 10, 10), stages(10)).A2.reached).toBe(true)
  })
})
