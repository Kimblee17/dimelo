import { describe, expect, it } from 'vitest'
import { afterTurn, conversationOver, conversationRatings, MAX_LEARNER_TURNS, missionSucceeded, pickWords, START_PROGRESS } from './mission'

const steps = ['plato', 'bebida', 'cuenta']

describe('mission — déroulé', () => {
  it('coche les sous-objectifs atteints, ignore les inconnus et les doublons', () => {
    const one = afterTurn(START_PROGRESS, { stepsDone: ['plato', 'inventado'], missionComplete: false }, steps)
    const two = afterTurn(one, { stepsDone: ['plato', 'bebida', 'bebida'], missionComplete: false }, steps)
    expect(one).toEqual({ stepsDone: ['plato'], learnerTurns: 1, concluded: false })
    expect(two.stepsDone).toEqual(['plato', 'bebida'])
    expect(two.learnerTurns).toBe(2)
  })

  it('réussie quand tous les sous-objectifs sont atteints', () => {
    const progress = afterTurn(START_PROGRESS, { stepsDone: steps, missionComplete: true }, steps)
    expect(missionSucceeded(progress, steps)).toBe(true)
    expect(conversationOver(progress, steps)).toBe(true)
  })

  it('le personnage qui conclut coche les sous-objectifs restants : mission réussie', () => {
    const one = afterTurn(START_PROGRESS, { stepsDone: ['bebida'], missionComplete: false }, steps)
    const progress = afterTurn(one, { stepsDone: ['plato'], missionComplete: true }, steps)
    expect(progress.stepsDone).toEqual(['bebida', 'plato', 'cuenta'])
    expect(conversationOver(progress, steps)).toBe(true)
    expect(missionSucceeded(progress, steps)).toBe(true)
  })

  it(`s'arrête après ${MAX_LEARNER_TURNS} répliques`, () => {
    let progress = START_PROGRESS
    for (let i = 0; i < MAX_LEARNER_TURNS - 1; i++) progress = afterTurn(progress, { stepsDone: [], missionComplete: false }, steps)
    expect(conversationOver(progress, steps)).toBe(false)
    progress = afterTurn(progress, { stepsDone: [], missionComplete: false }, steps)
    expect(conversationOver(progress, steps)).toBe(true)
  })
})

describe('mission — retour vers le SRS', () => {
  it('Good pour les mots employés, Again pour les ratés, raté l’emporte, inconnus ignorés', () => {
    const ratings = conversationRatings(['a', 'b', 'c'], ['a', 'b', 'z'], ['b', 'c', 'y'])
    expect([...ratings]).toEqual([
      ['a', 3],
      ['b', 1],
      ['c', 1],
    ])
  })
})

describe('mission — mots transmis', () => {
  it('étape de la mission d’abord, puis les plus proches ; en cours avant maîtrisés ; rien après', () => {
    const words = [
      { id: 'madrid-1', stageOrder: 1, mastered: false },
      { id: 'valencia-ok', stageOrder: 3, mastered: true },
      { id: 'valencia-1', stageOrder: 3, mastered: false },
      { id: 'toledo-1', stageOrder: 2, mastered: false },
      { id: 'bilbao-1', stageOrder: 5, mastered: false },
    ]
    expect(pickWords(words, 3)).toEqual(['valencia-1', 'valencia-ok', 'toledo-1', 'madrid-1'])
    expect(pickWords(words, 3, 2)).toEqual(['valencia-1', 'valencia-ok'])
  })
})
