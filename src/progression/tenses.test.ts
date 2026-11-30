import { describe, expect, it } from 'vitest'
import { unlockedTenses } from './tenses'

describe('unlockedTenses', () => {
  it('Madrid débloque le présent ; Salamanque le passé composé ; Málaga l’indefinido', () => {
    expect([...unlockedTenses(new Set(['madrid']))]).toEqual(['presente'])
    expect([...unlockedTenses(new Set(['madrid', 'toledo', 'salamanca']))]).toEqual(['presente', 'perfecto'])
    expect([...unlockedTenses(new Set(['madrid', 'salamanca', 'malaga']))]).toEqual(['presente', 'perfecto', 'indefinido'])
  })

  it('aucune étape débloquée : aucun temps', () => {
    expect(unlockedTenses(new Set()).size).toBe(0)
  })
})
