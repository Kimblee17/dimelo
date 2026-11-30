import { describe, expect, it } from 'vitest'
import type { SessionStep } from './compose'
import { trimToPace } from './pace'

const review = (id: string): SessionStep => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: false })
const recall = (id: string): SessionStep => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: true })
const challenge: SessionStep = { kind: 'challenge', challenge: { kind: 'conjugation', forms: [] } }
/** 10 s par étape, rien pour le défi. */
const estimateOf = (step: SessionStep) => (step.kind === 'challenge' ? 0 : 10_000)
const ids = (steps: SessionStep[]) => steps.map((s) => (s.kind === 'challenge' ? 'défi' : s.itemId))

describe('trimToPace', () => {
  const steps = [review('a'), review('b'), { kind: 'discover', itemId: 'n' } as SessionStep, review('c'), recall('n'), review('d'), review('e'), challenge]

  it('dans les temps (moins de 20 % de retard), rien ne change', () => {
    // 2 étapes faites, prévues 20 s, faites en 24 s.
    expect(trimToPace(steps, 2, 24_000, 70_000, estimateOf)).toBe(steps)
  })

  it('en retard, retire les dernières révisions jusqu’à retomber sous la durée prévue', () => {
    // 2 étapes en 45 s au lieu de 20 : 25 s de trop, il faut retirer 3 révisions de 10 s.
    expect(ids(trimToPace(steps, 2, 45_000, 70_000, estimateOf))).toEqual(['a', 'b', 'n', 'n', 'défi'])
  })

  it('garde les découvertes et leurs rappels, même si le retard reste', () => {
    expect(ids(trimToPace(steps, 2, 200_000, 60_000, estimateOf))).toEqual(['a', 'b', 'n', 'n', 'défi'])
  })

  it('une fois les révisions retirées, un nouvel appel ne retire rien de plus', () => {
    const trimmed = trimToPace(steps, 2, 45_000, 70_000, estimateOf)
    expect(trimToPace(trimmed, 3, 55_000, 70_000, estimateOf)).toBe(trimmed)
  })

  it('sans défi, ou une fois le défi atteint, rien ne change', () => {
    const noChallenge = steps.slice(0, -1)
    expect(trimToPace(noChallenge, 2, 200_000, 60_000, estimateOf)).toBe(noChallenge)
    expect(trimToPace(steps, 7, 500_000, 70_000, estimateOf)).toBe(steps)
  })
})
