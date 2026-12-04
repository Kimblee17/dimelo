import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../app/engine'
import { HOME, isTab, parentOf, type Screen } from './navigation'

describe('parentOf', () => {
  it('Aujourd’hui n’a pas de parent : le retour ferme l’app', () => {
    expect(parentOf(HOME)).toBeNull()
  })

  it('les onglets, la session et le bilan ramènent à Aujourd’hui', () => {
    const summary = {} as SessionSummary
    for (const screen of [{ name: 'journey' }, { name: 'carnet' }, { name: 'session' }, { name: 'done', summary }] as Screen[]) {
      expect(parentOf(screen), screen.name).toEqual(HOME)
    }
  })

  it('réglages, test et scène ramènent à l’écran d’où l’on vient', () => {
    const journey: Screen = { name: 'journey' }
    const settings: Screen = { name: 'settings', from: journey }
    expect(parentOf(settings)).toEqual(journey)
    expect(parentOf({ name: 'placement', from: settings })).toEqual(settings)
    expect(parentOf({ name: 'scene', stageId: 'madrid', from: journey })).toEqual(journey)
  })

  it('la conversation ramène au voyage', () => {
    expect(parentOf({ name: 'conversation', stageId: 'madrid' })).toEqual({ name: 'journey' })
  })
})

describe('isTab', () => {
  it('reconnaît les trois onglets', () => {
    expect(isTab(HOME)).toBe(true)
    expect(isTab({ name: 'journey' })).toBe(true)
    expect(isTab({ name: 'carnet' })).toBe(true)
    expect(isTab({ name: 'session' })).toBe(false)
  })
})
