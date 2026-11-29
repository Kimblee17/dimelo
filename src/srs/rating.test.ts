import { describe, expect, it } from 'vitest'
import { deduceRating, DEFAULT_MS, medianOf, referenceMs } from './rating'

describe('medianOf', () => {
  it('nombre impair et pair de valeurs', () => {
    expect(medianOf([5, 1, 3])).toBe(3)
    expect(medianOf([4, 1, 3, 2])).toBe(2.5)
  })
})

describe('referenceMs', () => {
  it('durée par défaut tant qu’il y a moins de 10 réponses', () => {
    expect(referenceMs('word', [1000, 2000, 3000])).toBe(DEFAULT_MS.word)
  })

  it('médiane des 20 réponses les plus récentes seulement', () => {
    const recent = [...Array(20).fill(2000), ...Array(5).fill(90_000)]
    expect(referenceMs('word', recent)).toBe(2000)
  })
})

describe('deduceRating', () => {
  const base = { ms: 5000, hint: 0 as const, referenceMs: 8000 }

  it('faux ou « je ne sais pas » → Again', () => {
    expect(deduceRating({ ...base, outcome: 'wrong' })).toBe(1)
    expect(deduceRating({ ...base, outcome: 'skipped' })).toBe(1)
  })

  it('juste avec indice, faute de frappe ou article → Hard', () => {
    expect(deduceRating({ ...base, outcome: 'exact', hint: 1 })).toBe(2)
    expect(deduceRating({ ...base, outcome: 'typo' })).toBe(2)
    expect(deduceRating({ ...base, outcome: 'article' })).toBe(2)
    expect(deduceRating({ ...base, outcome: 'self-hard' })).toBe(2)
  })

  it('juste mais lent (> 1,5 × la référence) → Hard', () => {
    expect(deduceRating({ ...base, outcome: 'exact', ms: 12_001 })).toBe(2)
  })

  it('juste et rapide (< 0,6 × la référence) → Easy', () => {
    expect(deduceRating({ ...base, outcome: 'exact', ms: 4000 })).toBe(4)
    expect(deduceRating({ ...base, outcome: 'accent', ms: 4000 })).toBe(4)
  })

  it('juste dans un temps normal → Good', () => {
    expect(deduceRating({ ...base, outcome: 'exact', ms: 6000 })).toBe(3)
    expect(deduceRating({ ...base, outcome: 'self-good', ms: 1000 })).toBe(3)
  })
})
