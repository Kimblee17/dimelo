import { describe, expect, it } from 'vitest'
import type { RatingValue } from '../shared/types'
import { weakTags, type TaggedAnswer } from './weak'

const answers = (tags: string[], ratings: RatingValue[]): TaggedAnswer[] => ratings.map((rating) => ({ tags, rating }))
const repeat = (rating: RatingValue, n: number): RatingValue[] => Array.from({ length: n }, () => rating)

describe('weakTags', () => {
  it('un tag sous 70 % de réussite est faible', () => {
    const history = answers(['hotel'], [...repeat(3, 6), ...repeat(1, 4)])
    expect(weakTags(history)).toEqual(new Set(['hotel']))
  })

  it('70 % pile n’est pas faible', () => {
    expect(weakTags(answers(['hotel'], [...repeat(3, 7), ...repeat(1, 3)]))).toEqual(new Set())
  })

  it('moins de 10 réponses : pas de jugement', () => {
    expect(weakTags(answers(['hotel'], repeat(1, 9)))).toEqual(new Set())
  })

  it('seules les 30 réponses les plus récentes comptent', () => {
    // 30 réponses récentes justes, puis 30 anciennes ratées.
    expect(weakTags(answers(['hotel'], [...repeat(4, 30), ...repeat(1, 30)]))).toEqual(new Set())
  })

  it('une réponse compte pour chacun de ses tags ; Hard ne compte pas comme réussi', () => {
    const history = [...answers(['transports', 'ville'], repeat(2, 10)), ...answers(['ville'], repeat(3, 20))]
    expect(weakTags(history)).toEqual(new Set(['transports', 'ville']))
  })
})
