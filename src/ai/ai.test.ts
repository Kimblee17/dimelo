import { describe, expect, it } from 'vitest'
import { loadContent } from '../content'
import { costOf, formatUsd } from './cost'
import { createFakeAi } from './fake'
import { parseDebrief, parseTurn, parseVerdict, verdictOutcome } from './parse'
import { conversationSystem, debriefPrompt, debriefSystem, judgePrompt, judgeSystem } from './prompts'
import { AiError, type ConversationSetup } from './types'

const content = loadContent()
const setup: ConversationSetup = {
  mission: content.missionsByStage.get('valencia')!,
  stage: content.stages.find((s) => s.id === 'valencia')!,
  words: [{ id: 'valencia:la-cuenta', es: 'la cuenta', fr: 'l’addition' }],
}

describe('ai — lecture des sorties', () => {
  it('réplique : sous-objectifs inconnus ignorés, réplique obligatoire', () => {
    expect(parseTurn('{"replyEs":" ¡Hola! ","stepsDone":["plato","x","plato"],"missionComplete":false}', ['plato'])).toEqual({
      replyEs: '¡Hola!',
      stepsDone: ['plato'],
      missionComplete: false,
    })
    expect(() => parseTurn('{"replyEs":"","stepsDone":[]}', [])).toThrow(AiError)
    expect(() => parseTurn('pas du JSON', [])).toThrow(AiError)
  })

  it('bilan : seuls les mots transmis, au plus 3 corrections complètes', () => {
    const correction = { learnerEs: 'yo quiero agua', betterEs: 'Quiero agua.', whyFr: 'Le pronom est inutile.' }
    const raw = JSON.stringify({
      used: ['a', 'inventé'],
      missed: ['b'],
      corrections: [correction, correction, { learnerEs: 'x' }, correction, correction],
    })
    expect(parseDebrief(raw, ['a', 'b'])).toEqual({ used: ['a'], missed: ['b'], corrections: [correction, correction, correction] })
  })

  it('verdict : converti comme les boutons de jugement', () => {
    expect(parseVerdict('{"verdict":"correct","correction":"x"}')).toEqual({ verdict: 'correct' })
    expect(parseVerdict('{"verdict":"acceptable","correction":"Quiero agua.","explicationFr":"Sans pronom."}').correction).toBe('Quiero agua.')
    expect(() => parseVerdict('{"verdict":"peut-être"}')).toThrow(AiError)
    expect(verdictOutcome('correct')).toBe('self-good')
    expect(verdictOutcome('acceptable')).toBe('self-hard')
    expect(verdictOutcome('incorrect')).toBe('wrong')
  })
})

describe('ai — prompts', () => {
  it('le prompt de conversation contient la mission, les sous-objectifs et les mots', () => {
    const system = conversationSystem(setup)
    expect(system).toContain(setup.mission.character.name)
    expect(system).toContain(setup.mission.openingEs)
    for (const step of setup.mission.steps) expect(system).toContain(step.id)
    expect(system).toContain('valencia:la-cuenta : la cuenta')
  })

  it('niveau annoncé : A1-A2 en saison 1, B1 en saison 2 (conversation, bilan, correction)', () => {
    const b1 = { ...setup, stage: content.stages.find((s) => s.id === 'zaragoza')! }
    expect(conversationSystem(setup)).toContain('niveau A1-A2')
    expect(conversationSystem(b1)).toContain('niveau B1')
    expect(conversationSystem(b1)).toContain('Deux ou trois phrases')
    expect(debriefSystem(setup)).toContain('niveau A1-A2')
    expect(debriefSystem(b1)).toContain('niveau B1')
    const request = { taskFr: 'Traduire', answer: 'Lo alquilo', model: 'Lo alquilo.' }
    expect(judgeSystem(request)).toContain('niveau A1-A2')
    expect(judgeSystem({ ...request, level: 'B1' })).toContain('niveau B1')
  })

  it('le bilan reprend la conversation ; la correction reprend la réponse', () => {
    expect(debriefPrompt(setup, [{ speaker: 'learner', text: 'La cuenta, por favor' }])).toContain('Apprenant : La cuenta, por favor')
    expect(judgePrompt({ taskFr: 'Traduire', answer: 'Quiero agua', model: 'Quiero un vaso de agua.' })).toContain('Quiero agua')
    const prompt = judgePrompt({ taskFr: 'Traduire', answer: 'Agua', model: 'Quiero agua.', accepted: ['Quiero agua.', 'Agua, por favor.'] })
    expect(prompt).toContain('Autres réponses justes : Agua, por favor.')
    expect(judgePrompt({ taskFr: 'Traduire', answer: 'Agua', model: 'Quiero agua.' })).not.toContain('Autres réponses')
    expect(judgePrompt({ taskFr: 'Saluer', answer: 'Hola', model: 'Hola.', keywords: [['hola', 'buenas']] })).toContain(
      'Mots-clés attendus : hola ou buenas',
    )
  })
})

describe('ai — coût', () => {
  it('estime le coût selon le modèle', () => {
    const usage = { input: 1_000_000, output: 100_000, cacheWrite: 0, cacheRead: 1_000_000 }
    expect(costOf(usage, 'opus')).toBeCloseTo(4 + 2 + 0.2)
    expect(costOf(usage, 'haiku')).toBeCloseTo(0.1 + 0.05 + 0.01)
    expect(formatUsd(0.004)).toBe('moins d’un centime')
    expect(formatUsd(0)).toBe('0,00 $')
  })
})

describe('ai — fausse IA', () => {
  it('coche un sous-objectif par réplique et compte les mots employés au bilan', async () => {
    const conversation = createFakeAi().converse(setup)
    const turns = []
    for (const text of ['Una paella', 'Agua', 'La cuenta, por favor']) turns.push(await conversation.send(text))
    expect(turns.map((t) => t.stepsDone)).toEqual([['plato'], ['bebida'], ['cuenta']])
    expect(turns[2].missionComplete).toBe(true)
    const debrief = await conversation.debrief([{ speaker: 'learner', text: 'La cuenta, por favor' }])
    expect(debrief.used).toEqual(['valencia:la-cuenta'])
  })
})
