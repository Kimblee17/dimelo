import { describe, expect, it } from 'vitest'
import { DEFAULT_MS } from '../srs/rating'
import type { ExerciseType } from '../shared/types'
import {
  budgetFor,
  composeSession,
  expandFailedDirect,
  NEW_ITEM_GAP,
  reinsertLater,
  type ComposeInput,
  type ReviewCandidate,
  type CoreStep,
  type SessionStep,
} from './compose'

const now = new Date('2026-12-01T09:00:00Z')
const minutes = (n: number) => n * 60_000
const durationOf = (exercise: ExerciseType) => DEFAULT_MS[exercise]

function review(itemId: string, overrides: Partial<ReviewCandidate> = {}): ReviewCandidate {
  return { itemId, dueAt: new Date(now.getTime() - 1000), retrievability: 0.5, exercise: 'word', ...overrides }
}

function input(overrides: Partial<ComposeInput> = {}): ComposeInput {
  return { now, budgetMs: minutes(12), reviews: [], newItemIds: [], newPerSession: 6, durationOf, ...overrides }
}

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`)

/** Positions de toutes les étapes concernant un item. */
function positionsOf(steps: CoreStep[], itemId: string): number[] {
  return steps.flatMap((s, i) => (s.itemId === itemId ? [i] : []))
}

function expectNewItemsSpaced(steps: CoreStep[]) {
  const discovered = steps.filter((s) => s.kind === 'discover').map((s) => s.itemId)
  for (const id of discovered) {
    const positions = positionsOf(steps, id)
    expect(positions).toHaveLength(3)
    expect(steps[positions[0]].kind).toBe('discover')
    for (let i = 1; i < positions.length; i++) {
      expect(positions[i] - positions[i - 1]).toBeGreaterThan(NEW_ITEM_GAP)
    }
  }
}

describe('composeSession', () => {
  it('sans historique : 6 découvertes, chacune rappelée 2 fois et bien espacée', () => {
    const { steps, newCount, deferredReviews } = composeSession(input({ newItemIds: ids('n', 10) }))
    expect(newCount).toBe(6)
    expect(deferredReviews).toBe(0)
    expect(steps.filter((s) => s.kind === 'discover')).toHaveLength(6)
    expectNewItemsSpaced(steps)
  })

  it("commence par les révisions les plus fragiles (échauffement)", () => {
    const reviews = [
      review('solide', { retrievability: 0.95 }),
      review('fragile', { retrievability: 0.2 }),
      review('moyen', { retrievability: 0.6 }),
    ]
    const { steps } = composeSession(input({ reviews }))
    expect(steps.map((s) => s.itemId)).toEqual(['fragile', 'moyen', 'solide'])
  })

  it('mêle révisions et nouveautés en gardant les rappels espacés', () => {
    const reviews = ids('r', 40).map((id) => review(id))
    const { steps, newCount } = composeSession(input({ reviews, newItemIds: ids('n', 10) }))
    expect(newCount).toBe(6)
    expect(steps.filter((s) => s.kind === 'exercise' && !s.isNew)).toHaveLength(40)
    expectNewItemsSpaced(steps)
  })

  it('trop de révisions dues : aucune nouveauté, le reste est reporté, le budget est tenu', () => {
    const reviews = ids('r', 120).map((id) => review(id))
    const result = composeSession(input({ reviews, newItemIds: ids('n', 10) }))
    expect(result.newCount).toBe(0)
    expect(result.steps).toHaveLength(90) // 12 min / 8 s
    expect(result.deferredReviews).toBe(30)
    expect(result.plannedMs).toBeLessThanOrEqual(minutes(12))
  })

  it('complète avec les items dus dans les 24 h, pas au-delà', () => {
    const reviews = [
      review('demain', { dueAt: new Date(now.getTime() + 20 * 3_600_000) }),
      review('plus-tard', { dueAt: new Date(now.getTime() + 3 * 86_400_000) }),
    ]
    const { steps } = composeSession(input({ reviews }))
    expect(steps.map((s) => s.itemId)).toEqual(['demain'])
  })

  it("évite deux fois de suite le même type d'exercice quand c'est possible", () => {
    const reviews = [
      review('a', { exercise: 'word', retrievability: 0.1 }),
      review('b', { exercise: 'word', retrievability: 0.2 }),
      review('c', { exercise: 'cloze', retrievability: 0.3 }),
    ]
    const { steps } = composeSession(input({ reviews, budgetMs: minutes(0.1) + 20_000 }))
    // Échauffement (15 % de 26 s ≈ 4 s) : « a » ; puis « c » passe avant « b » pour alterner.
    expect(steps.map((s) => s.itemId)).toEqual(['a', 'c', 'b'])
  })

  it("ne dépasse jamais le budget", () => {
    const reviews = ids('r', 30).map((id, i) => review(id, { exercise: i % 2 ? 'cloze' : 'word' }))
    const result = composeSession(input({ reviews, newItemIds: ids('n', 10), budgetMs: minutes(5) }))
    expect(result.plannedMs).toBeLessThanOrEqual(minutes(5))
  })

  it('un seul nouvel item sans révision : découverte puis deux rappels serrés, faute de matière', () => {
    const { steps } = composeSession(input({ newItemIds: ['n0'] }))
    expect(steps).toHaveLength(3)
    expect(steps.map((s) => (s.kind === 'discover' ? `D${s.itemId}` : `R${s.itemId}`))).toEqual(['Dn0', 'Rn0', 'Rn0'])
  })

  it('deux nouveaux items sans révision : chacun découvert puis rappelé deux fois, découvertes d’abord', () => {
    const { steps } = composeSession(input({ newItemIds: ['n0', 'n1'] }))
    expect(steps).toHaveLength(6)
    expect(steps.map((s) => (s.kind === 'discover' ? `D${s.itemId}` : `R${s.itemId}`))).toEqual([
      'Dn0',
      'Dn1',
      'Rn0',
      'Rn1',
      'Rn0',
      'Rn1',
    ])
    for (const id of ['n0', 'n1']) {
      const positions = positionsOf(steps, id)
      expect(positions).toHaveLength(3)
      expect(steps[positions[0]].kind).toBe('discover')
      expect(steps.slice(positions[1], positions[2] + 1).every((s) => s.kind === 'exercise')).toBe(true)
    }
  })
})

describe('reinsertLater', () => {
  it('réinsère l’exercice 4 étapes plus loin, ou à la fin', () => {
    const steps: CoreStep[] = ids('s', 6).map((id) => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: false }))
    const failed = { kind: 'exercise' as const, itemId: 'x', exercise: 'word' as const, isNew: false }
    expect(reinsertLater(steps, 1, failed).map((s) => s.itemId)).toEqual(['s0', 's1', 's2', 's3', 's4', 'x', 's5'])
    expect(reinsertLater(steps, 4, failed).map((s) => s.itemId)).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'x'])
  })

  it('laisse le défi en dernier', () => {
    const core: SessionStep[] = ids('s', 3).map((id) => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: false }))
    const steps: SessionStep[] = [...core, { kind: 'challenge', challenge: { kind: 'conjugation', forms: [] } }]
    const failed = { kind: 'exercise' as const, itemId: 'x', exercise: 'word' as const, isNew: false }
    const order = reinsertLater(steps, 1, failed).map((s) => (s.kind === 'challenge' ? 'défi' : s.itemId))
    expect(order).toEqual(['s0', 's1', 's2', 'x', 'défi'])
  })
})

describe('budgetFor', () => {
  it('retire 30 s de bilan à la durée cible', () => {
    expect(budgetFor(12)).toBe(minutes(12) - 30_000)
    expect(budgetFor(10)).toBe(minutes(10) - 30_000)
  })

  it('avec un défi, retire aussi ses 2 min 30', () => {
    expect(budgetFor(12, true)).toBe(minutes(12) - 30_000 - 150_000)
  })
})

describe('composeSession — points faibles', () => {
  const later = (itemId: string) => review(itemId, { dueAt: new Date(now.getTime() + 10 * 86_400_000) })

  it('ajoute des items faibles non dus, jusqu’à 15 % du budget', () => {
    const weakExtras = ids('faible', 30).map(later)
    const { steps } = composeSession(input({ budgetMs: minutes(10), weakExtras }))
    // 15 % de 10 min = 90 s, soit 11 exercices « mot » de 8 s.
    expect(steps.filter((s) => s.itemId.startsWith('faible'))).toHaveLength(11)
  })

  it('n’ajoute pas deux fois un item déjà dû', () => {
    const { steps } = composeSession(input({ reviews: [review('a')], weakExtras: [review('a'), later('b')] }))
    expect(steps.map((s) => s.itemId)).toEqual(['a', 'b'])
  })

  it('pas de points faibles quand des révisions dues sont reportées', () => {
    const reviews = ids('r', 100).map((id) => review(id))
    const { steps, deferredReviews } = composeSession(input({ reviews, weakExtras: [later('faible')] }))
    expect(deferredReviews).toBeGreaterThan(0)
    expect(steps.some((s) => s.itemId === 'faible')).toBe(false)
  })

  it('les items faibles passent avant les items dus dans les 24 h', () => {
    const soon = review('bientot', { dueAt: new Date(now.getTime() + 3_600_000) })
    const { steps } = composeSession(input({ budgetMs: 60_000, reviews: [soon], weakExtras: [later('faible')] }))
    expect(steps.map((s) => s.itemId)).toEqual(['faible', 'bientot'])
  })
})

describe('composeSession — rappels de conjugaison', () => {
  it('les rappels d’un nouveau verbe sont des conjugaisons, et leur coût suit cette durée', () => {
    const { steps } = composeSession(
      input({ newItemIds: ['verb:ser:presente', 'w1'], recallExerciseOf: (id) => (id.startsWith('verb:') ? 'conjugation' : 'word') }),
    )
    const recalls = steps.filter((s) => s.kind === 'exercise' && s.itemId === 'verb:ser:presente')
    expect(recalls).toHaveLength(2)
    expect(recalls.every((s) => s.kind === 'exercise' && s.exercise === 'conjugation')).toBe(true)
    expect(steps.filter((s) => s.kind === 'exercise' && s.itemId === 'w1').every((s) => s.kind === 'exercise' && s.exercise === 'word')).toBe(true)
  })
})

describe('composeSession — rappel direct (test de positionnement)', () => {
  it('une nouveauté d’une étape validée est demandée tout de suite, sans découverte ni rappels', () => {
    const { steps, newCount } = composeSession(input({ newItemIds: ['direct', 'normal'], directItemIds: new Set(['direct']) }))
    expect(newCount).toBe(2)
    expect(steps.filter((s) => s.kind === 'exercise' && s.itemId === 'direct')).toEqual([
      { kind: 'exercise', itemId: 'direct', exercise: 'word', isNew: true, direct: true },
    ])
    expect(steps.some((s) => s.kind === 'discover' && s.itemId === 'direct')).toBe(false)
    expect(positionsOf(steps, 'normal')).toHaveLength(3)
  })

  it('un rappel direct coûte un seul exercice dans le budget', () => {
    const many = ids('n', 6)
    const budgetMs = 4 * DEFAULT_MS.word
    expect(composeSession(input({ budgetMs, newItemIds: many })).newCount).toBe(1)
    expect(composeSession(input({ budgetMs, newItemIds: many, directItemIds: new Set(many) })).newCount).toBe(4)
  })
})

describe('expandFailedDirect', () => {
  const direct = { kind: 'exercise' as const, itemId: 'x', exercise: 'word' as const, isNew: true, direct: true }
  const others: SessionStep[] = ids('s', 10).map((id) => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: false }))
  const names = (steps: SessionStep[]) => steps.map((s) => (s.kind === 'challenge' ? 'défi' : s.kind === 'discover' ? `fiche:${s.itemId}` : s.itemId))

  it('rappel direct raté : la fiche juste après, puis deux rappels espacés', () => {
    const steps = [direct, ...others]
    const expanded = expandFailedDirect(steps, 0, direct)
    expect(names(expanded).slice(0, 11)).toEqual(['x', 'fiche:x', 's0', 's1', 's2', 'x', 's3', 's4', 's5', 'x', 's6'])
    expect(expanded.filter((s) => s.kind === 'exercise' && s.itemId === 'x' && !s.direct)).toHaveLength(2)
  })

  it('les rappels restent avant le défi, même rapprochés', () => {
    const challenge: SessionStep = { kind: 'challenge', challenge: { kind: 'conjugation', forms: [] } }
    const steps: SessionStep[] = [others[0], direct, others[1], challenge]
    expect(names(expandFailedDirect(steps, 1, direct))).toEqual(['s0', 'x', 'fiche:x', 's1', 'x', 'x', 'défi'])
  })
})
