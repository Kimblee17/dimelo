import { describe, expect, it } from 'vitest'
import type { Item } from '../content/types'
import { applyRating, exerciseForLevel, isMastered, maxLevelFor } from './ladder'

function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'test:el-billete',
    kind: 'word',
    es: 'el billete',
    fr: 'le billet',
    gender: 'm',
    accept: [],
    level: 'A1',
    stageId: 'madrid',
    tags: [],
    source: 'core',
    ...overrides,
  }
}

const cloze = [{ es: 'El ___', fr: 'Le billet', answer: 'billete' }]
const sentences = [{ fr: 'J’ai le billet', es: 'Tengo el billete', accept: [] }]
const situations = [{ promptEs: '¿Billete?', promptFr: 'Montre ton billet', keywords: [['billete']], modelEs: 'Aquí tiene mi billete' }]

describe('maxLevelFor', () => {
  it('dépend du contenu disponible, sans trou', () => {
    expect(maxLevelFor(makeItem())).toBe(1)
    expect(maxLevelFor(makeItem({ cloze }))).toBe(2)
    expect(maxLevelFor(makeItem({ cloze, sentences }))).toBe(3)
    expect(maxLevelFor(makeItem({ cloze, sentences, situations }))).toBe(4)
    expect(maxLevelFor(makeItem({ sentences, situations }))).toBe(1)
  })
})

describe('exerciseForLevel', () => {
  it('associe un exercice à chaque palier', () => {
    expect(exerciseForLevel(1)).toBe('word')
    expect(exerciseForLevel(2)).toBe('cloze')
    expect(exerciseForLevel(3)).toBe('sentence')
    expect(exerciseForLevel(4)).toBe('situation')
  })
})

describe('applyRating', () => {
  it('monte après deux Good ou Easy consécutifs', () => {
    const once = applyRating({ ladder: 1, streakAtLevel: 0 }, 3, 2)
    expect(once).toEqual({ ladder: 1, streakAtLevel: 1 })
    expect(applyRating(once, 4, 2)).toEqual({ ladder: 2, streakAtLevel: 0 })
  })

  it('ne dépasse pas le palier maximum', () => {
    expect(applyRating({ ladder: 2, streakAtLevel: 1 }, 3, 2)).toEqual({ ladder: 2, streakAtLevel: 2 })
  })

  it('Hard remet la série à zéro sans descendre', () => {
    expect(applyRating({ ladder: 2, streakAtLevel: 1 }, 2, 4)).toEqual({ ladder: 2, streakAtLevel: 0 })
  })

  it('Again fait descendre d’un palier, jamais sous 1', () => {
    expect(applyRating({ ladder: 2, streakAtLevel: 1 }, 1, 4)).toEqual({ ladder: 1, streakAtLevel: 0 })
    expect(applyRating({ ladder: 1, streakAtLevel: 1 }, 1, 4)).toEqual({ ladder: 1, streakAtLevel: 0 })
  })
})

describe('isMastered', () => {
  it('exige le palier maximum et une stabilité d’au moins 21 jours', () => {
    expect(isMastered({ ladder: 2, streakAtLevel: 0 }, 2, 21)).toBe(true)
    expect(isMastered({ ladder: 2, streakAtLevel: 0 }, 2, 20)).toBe(false)
    expect(isMastered({ ladder: 1, streakAtLevel: 0 }, 2, 60)).toBe(false)
  })
})
