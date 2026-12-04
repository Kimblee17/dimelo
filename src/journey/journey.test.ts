import { describe, expect, it } from 'vitest'
import type { Stage } from '../content/types'
import { journeyOf, sceneLineRating, scenePassed, type StageInput } from './journey'

const stage = (id: string, order: number): Stage => ({ id, order, city: id, title: id, theme: '', grammar: '', season: 1, coords: [-3.7, 40.4] })
const items = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}:${i}`)

const inputs: StageInput[] = [
  { stage: stage('madrid', 1), itemIds: items('madrid', 10), hasScene: true },
  { stage: stage('toledo', 2), itemIds: items('toledo', 10), hasScene: true },
  { stage: stage('valencia', 3), itemIds: [], hasScene: false },
  { stage: stage('barcelona', 4), itemIds: items('barcelona', 5), hasScene: true },
]

/** Paliers : les `n` premiers items de chaque étape listée sont au palier 2. */
const ladders = (ready: Record<string, number>) => (itemId: string) => {
  const [prefix, index] = itemId.split(':')
  return Number(index) < (ready[prefix] ?? 0) ? 2 : 1
}

describe('journeyOf', () => {
  it('au départ : Madrid ouverte et en cours, les autres verrouillées ou à venir', () => {
    const journey = journeyOf(inputs, () => undefined, [])
    expect(journey.stages.map((s) => s.state)).toEqual(['open', 'locked', 'soon', 'locked'])
    expect(journey.current.stage.id).toBe('madrid')
    expect(journey.unlocked).toEqual(['madrid'])
  })

  it('la scène est disponible à partir de 70 % des items au palier 2', () => {
    expect(journeyOf(inputs, ladders({ madrid: 6 }), []).stages[0]).toMatchObject({ readyCount: 6, ratio: 0.6, sceneAvailable: false })
    expect(journeyOf(inputs, ladders({ madrid: 7 }), []).stages[0]).toMatchObject({ readyCount: 7, sceneAvailable: true })
  })

  it('une scène réussie termine l’étape et ouvre la suivante, qui devient l’étape en cours', () => {
    const journey = journeyOf(inputs, ladders({ madrid: 10 }), [{ stageId: 'madrid', sceneDoneAt: '2026-12-01T10:00:00Z' }])
    expect(journey.stages.map((s) => s.state)).toEqual(['done', 'open', 'soon', 'locked'])
    expect(journey.stages[0]).toMatchObject({ sceneAvailable: false, sceneDoneAt: '2026-12-01T10:00:00Z' })
    expect(journey.current.stage.id).toBe('toledo')
    expect(journey.unlocked).toEqual(['madrid', 'toledo'])
  })

  it('une étape sans contenu interrompt le voyage : la dernière réussie reste l’étape en cours', () => {
    const records = [
      { stageId: 'madrid', sceneDoneAt: '2026-12-01T10:00:00Z' },
      { stageId: 'toledo', sceneDoneAt: '2026-12-05T10:00:00Z' },
    ]
    const journey = journeyOf(inputs, () => 2, records)
    expect(journey.stages.map((s) => s.state)).toEqual(['done', 'done', 'soon', 'locked'])
    expect(journey.current.stage.id).toBe('toledo')
  })

  it('une étape validée par le test de positionnement compte comme réussie', () => {
    const journey = journeyOf(inputs, () => undefined, [{ stageId: 'madrid', validatedByPlacement: true }])
    expect(journey.stages[1].state).toBe('open')
  })

  it('les étapes sont prises dans l’ordre du voyage, quel que soit l’ordre reçu', () => {
    expect(journeyOf([...inputs].reverse(), () => undefined, []).stages.map((s) => s.stage.id)).toEqual(['madrid', 'toledo', 'valencia', 'barcelona'])
  })
})

describe('scènes', () => {
  it('note d’une réplique : ratée, approximative ou juste', () => {
    expect(sceneLineRating('wrong', 0)).toBe(1)
    expect(sceneLineRating('skipped', 0)).toBe(1)
    expect(sceneLineRating('self-hard', 0)).toBe(2)
    expect(sceneLineRating('exact', 1)).toBe(2)
    expect(sceneLineRating('self-good', 0)).toBe(3)
    expect(sceneLineRating('accent', 0)).toBe(3)
  })

  it('réussie avec au plus une réplique ratée', () => {
    expect(scenePassed([3, 1, 2, 3])).toBe(true)
    expect(scenePassed([1, 1, 3, 3])).toBe(false)
  })
})
