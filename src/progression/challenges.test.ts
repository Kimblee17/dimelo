import { describe, expect, it } from 'vitest'
import { burstThemes, conjugationOpen } from './challenges'

describe('conditions d’accès aux défis', () => {
  it('rafale : un thème a au moins 10 mots au palier 2 ou plus ; les plus fournis d’abord', () => {
    const words = [
      ...Array.from({ length: 10 }, () => ({ tags: ['famille'], ladder: 2 })),
      ...Array.from({ length: 12 }, () => ({ tags: ['description', 'famille'], ladder: 3 })),
      ...Array.from({ length: 9 }, () => ({ tags: ['hotel'], ladder: 4 })),
      ...Array.from({ length: 20 }, () => ({ tags: ['ville'], ladder: 1 })),
    ]
    expect(burstThemes(words)).toEqual(['famille', 'description'])
    expect(burstThemes([])).toEqual([])
  })

  it('conjugaison : au moins 5 verbes différents', () => {
    expect(conjugationOpen(['ser', 'estar', 'tener', 'hacer'])).toBe(false)
    expect(conjugationOpen(['ser', 'ser', 'estar', 'tener', 'hacer'])).toBe(false)
    expect(conjugationOpen(['ser', 'estar', 'tener', 'hacer', 'ir'])).toBe(true)
  })
})
