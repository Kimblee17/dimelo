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
    imperfecto: ['tenía', 'tenías', 'tenía', 'teníamos', 'teníais', 'tenían'],
    futuro: ['tendré', 'tendrás', 'tendrá', 'tendremos', 'tendréis', 'tendrán'],
    condicional: ['tendría', 'tendrías', 'tendría', 'tendríamos', 'tendríais', 'tendrían'],
    subjuntivo: ['tenga', 'tengas', 'tenga', 'tengamos', 'tengáis', 'tengan'],
  },
}

describe('verbItems', () => {
  it('les temps de la saison 2 sont de niveau B1, les autres gardent le niveau du verbe', () => {
    const levels = Object.fromEntries(verbItems(tener).map((i) => [i.verb!.tense, i.level]))
    expect(levels).toEqual({ presente: 'A1', perfecto: 'A1', indefinido: 'A1', imperfecto: 'B1', futuro: 'B1', condicional: 'B1', subjuntivo: 'B1' })
    expect(verbItems(tener).find((i) => i.verb!.tense === 'subjuntivo')!.fr).toBe('avoir — subjonctif présent')
  })

  it('un item par temps, avec les tags du temps et de la régularité', () => {
    const items = verbItems(tener)
    expect(items.map((i) => i.id)).toEqual([
      'verb:tener:presente',
      'verb:tener:perfecto',
      'verb:tener:indefinido',
      'verb:tener:imperfecto',
      'verb:tener:futuro',
      'verb:tener:condicional',
      'verb:tener:subjuntivo',
    ])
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
