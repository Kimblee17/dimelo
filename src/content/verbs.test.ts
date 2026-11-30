import { describe, expect, it } from 'vitest'
import type { Item, Verb } from './types'
import { conjugated, interleave, verbItems } from './verbs'

const tener: Verb = {
  id: 'tener',
  infinitive: 'tener',
  fr: 'avoir',
  irregular: true,
  level: 'A1',
  stageId: 'madrid',
  tags: ['verbes'],
  forms: {
    presente: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
    perfecto: ['he tenido', 'has tenido', 'ha tenido', 'hemos tenido', 'habéis tenido', 'han tenido'],
    indefinido: ['tuve', 'tuviste', 'tuvo', 'tuvimos', 'tuvisteis', 'tuvieron'],
  },
}

describe('verbItems', () => {
  it('un item par temps, avec les tags du temps et de la régularité', () => {
    const items = verbItems(tener)
    expect(items.map((i) => i.id)).toEqual(['verb:tener:presente', 'verb:tener:perfecto', 'verb:tener:indefinido'])
    expect(items[0]).toMatchObject({
      kind: 'verb',
      es: 'tener',
      fr: 'avoir — présent',
      stageId: 'madrid',
      tags: ['verbes', 'presente', 'presente-irregular'],
      verb: { verbId: 'tener', tense: 'presente' },
    })
  })
})

describe('conjugated', () => {
  it('donne la forme et les pronoms acceptés', () => {
    expect(conjugated(tener, 'presente', 3)).toEqual({ form: 'tenemos', pronouns: ['nosotros', 'nosotras'] })
    expect(conjugated(tener, 'indefinido', 2)).toEqual({ form: 'tuvo', pronouns: ['él', 'ella', 'usted'] })
  })
})

describe('interleave', () => {
  const word = (n: number) => ({ id: `w${n}` }) as Item
  const verb = (n: number) => ({ id: `v${n}` }) as Item

  it('glisse un verbe tous les N items, puis ajoute les verbes restants', () => {
    const ids = interleave([1, 2, 3, 4, 5].map(word), [1, 2, 3].map(verb), 2).map((i) => i.id)
    expect(ids).toEqual(['w1', 'w2', 'v1', 'w3', 'w4', 'v2', 'w5', 'v3'])
  })
})
