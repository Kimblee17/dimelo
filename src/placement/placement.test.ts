import { describe, expect, it } from 'vitest'
import {
  buildPlacement,
  isKnown,
  placementResult,
  shouldStop,
  type PlacementAnswer,
  type PlacementStage,
} from './placement'

const defaultMs = (exercise: 'word' | 'conjugation') => (exercise === 'word' ? 8000 : 7000)
const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`)
let seed = 0.37
const random = () => (seed = (seed * 9301 + 0.49297) % 1)

/** Une étape de 6 questions (5 mots + 1 conjugaison). */
function stage(stageId: string): PlacementStage {
  return {
    stageId,
    questions: [...ids(`${stageId}:w`, 5).map((itemId) => ({ itemId, exercise: 'word' as const })), { itemId: `${stageId}:v`, exercise: 'conjugation', person: 0 }],
  }
}

/** Réponses : les `right` premières questions justes et rapides, les autres fausses. */
function answersFor(s: PlacementStage, right: number): PlacementAnswer[] {
  return s.questions.map((q, i) => ({ itemId: q.itemId, exercise: q.exercise, outcome: i < right ? 'exact' : 'wrong', hint: 0, ms: 3000 }))
}

const known = (answers: PlacementAnswer[]) => new Set(answers.filter((a) => isKnown(a, defaultMs)).map((a) => a.itemId))

describe('buildPlacement', () => {
  it('5 mots tirés au hasard et 1 conjugaison par étape, dans l’ordre ; une étape sans rien à tester est sautée', () => {
    const plan = buildPlacement(
      [
        { stageId: 'madrid', words: ids('m', 20), verbs: ['vm1', 'vm2'] },
        { stageId: 'toledo', words: [], verbs: [] },
        { stageId: 'valencia', words: ids('v', 3), verbs: [] },
      ],
      random,
    )
    expect(plan.map((s) => s.stageId)).toEqual(['madrid', 'valencia'])
    const [madrid, valencia] = plan
    expect(madrid.questions.filter((q) => q.exercise === 'word')).toHaveLength(5)
    expect(new Set(madrid.questions.map((q) => q.itemId)).size).toBe(6)
    const verb = madrid.questions.at(-1)!
    expect(verb.exercise).toBe('conjugation')
    expect(['vm1', 'vm2']).toContain(verb.itemId)
    expect(verb.person).toBeGreaterThanOrEqual(0)
    expect(valencia.questions.map((q) => q.itemId).sort()).toEqual(['v0', 'v1', 'v2'])
  })
})

describe('isKnown', () => {
  const answer = (overrides: Partial<PlacementAnswer>): PlacementAnswer => ({ itemId: 'x', exercise: 'word', outcome: 'exact', hint: 0, ms: 5000, ...overrides })

  it('juste en moins de 1,5 × la durée par défaut, sans indice', () => {
    expect(isKnown(answer({}), defaultMs)).toBe(true)
    expect(isKnown(answer({ outcome: 'accent' }), defaultMs)).toBe(true)
    expect(isKnown(answer({ ms: 11_999 }), defaultMs)).toBe(true)
    expect(isKnown(answer({ ms: 12_000 }), defaultMs)).toBe(false)
    expect(isKnown(answer({ exercise: 'conjugation', ms: 10_500 }), defaultMs)).toBe(false)
    expect(isKnown(answer({ hint: 1 }), defaultMs)).toBe(false)
    expect(isKnown(answer({ outcome: 'wrong' }), defaultMs)).toBe(false)
    expect(isKnown(answer({ outcome: 'skipped' }), defaultMs)).toBe(false)
    expect(isKnown(answer({ outcome: 'self-hard' }), defaultMs)).toBe(false)
    expect(isKnown(answer({ outcome: 'self-good' }), defaultMs)).toBe(true)
  })
})

describe('shouldStop', () => {
  it('s’arrête après 2 étapes consécutives à 2/6 ou moins', () => {
    const [a, b, c] = [stage('a'), stage('b'), stage('c')]
    expect(shouldStop([a], known(answersFor(a, 0)))).toBe(false)
    expect(shouldStop([a, b], known([...answersFor(a, 2), ...answersFor(b, 1)]))).toBe(true)
    expect(shouldStop([a, b], known([...answersFor(a, 3), ...answersFor(b, 0)]))).toBe(false)
    expect(shouldStop([a, b, c], known([...answersFor(a, 0), ...answersFor(b, 6), ...answersFor(c, 0)]))).toBe(false)
  })
})

describe('placementResult', () => {
  const order = ['madrid', 'toledo', 'valencia']

  it('valide les étapes à 5/6 ou plus tant que toutes les précédentes le sont ; garde les items connus', () => {
    const played = order.map(stage)
    const answers = [...answersFor(played[0], 6), ...answersFor(played[1], 5), ...answersFor(played[2], 6)]
    const result = placementResult(played, answers, order, new Set(), defaultMs)
    expect(result.validatedStages).toEqual(['madrid', 'toledo', 'valencia'])
    expect(result.stagesTested).toEqual(order)
    expect(result.knownItemIds).toHaveLength(17)
  })

  it('une étape sous 5/6 interrompt la chaîne', () => {
    const played = order.map(stage)
    const answers = [...answersFor(played[0], 6), ...answersFor(played[1], 4), ...answersFor(played[2], 6)]
    expect(placementResult(played, answers, order, new Set(), defaultMs).validatedStages).toEqual(['madrid'])
  })

  it('une étape déjà réussie compte comme validée pour la suite, sans être revalidée', () => {
    const played = [stage('toledo')]
    const result = placementResult(played, answersFor(played[0], 6), order, new Set(['madrid']), defaultMs)
    expect(result.validatedStages).toEqual(['toledo'])
  })

  it('les étapes non jouées (test arrêté) ne sont pas validées ; un test refusé ne valide rien', () => {
    const played = [stage('madrid')]
    expect(placementResult(played, answersFor(played[0], 6), order, new Set(), defaultMs).validatedStages).toEqual(['madrid'])
    expect(placementResult([], [], order, new Set(), defaultMs)).toEqual({ stagesTested: [], knownItemIds: [], validatedStages: [] })
  })
})
