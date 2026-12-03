import { describe, expect, it } from 'vitest'
import { unlockedTenses } from './tenses'

describe('unlockedTenses', () => {
  it('Madrid débloque le présent ; Salamanque le passé composé ; Málaga l’indefinido', () => {
    expect([...unlockedTenses(new Set(['madrid']))]).toEqual(['presente'])
    expect([...unlockedTenses(new Set(['madrid', 'toledo', 'salamanca']))]).toEqual(['presente', 'perfecto'])
    expect([...unlockedTenses(new Set(['madrid', 'salamanca', 'malaga']))]).toEqual(['presente', 'perfecto', 'indefinido'])
  })

  it('saison 2 : Oviedo l’imparfait, Pamplona le futur, Palma le conditionnel, Santander le subjonctif', () => {
    const s1 = ['madrid', 'salamanca', 'malaga']
    expect([...unlockedTenses(new Set([...s1, 'zaragoza', 'oviedo']))]).toEqual(['presente', 'perfecto', 'indefinido', 'imperfecto'])
    expect([...unlockedTenses(new Set([...s1, 'oviedo', 'pamplona', 'palma', 'santander']))]).toEqual([
      'presente', 'perfecto', 'indefinido', 'imperfecto', 'futuro', 'condicional', 'subjuntivo',
    ])
  })

  it('aucune étape débloquée : aucun temps', () => {
    expect(unlockedTenses(new Set()).size).toBe(0)
  })
})
