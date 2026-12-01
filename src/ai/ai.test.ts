import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import { loadContent } from '../content'
import { toAiError } from './client'
import { costOf, formatUsd } from './cost'
import { createFakeAi } from './fake'
import { parseDebrief, parseTurn, parseVerdict, verdictOutcome } from './parse'
import { conversationSystem, debriefPrompt, judgePrompt } from './prompts'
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

  it('le bilan reprend la conversation ; la correction reprend la réponse', () => {
    expect(debriefPrompt(setup, [{ speaker: 'learner', text: 'La cuenta, por favor' }])).toContain('Apprenant : La cuenta, por favor')
    expect(judgePrompt({ taskFr: 'Traduire', answer: 'Quiero agua', model: 'Quiero un vaso de agua.' })).toContain('Quiero agua')
  })
})

describe('ai — coût et erreurs', () => {
  it('estime le coût selon le modèle', () => {
    const usage = { input: 1_000_000, output: 100_000, cacheWrite: 0, cacheRead: 1_000_000 }
    expect(costOf(usage, 'opus')).toBeCloseTo(4 + 2 + 0.2)
    expect(costOf(usage, 'haiku')).toBeCloseTo(0.1 + 0.05 + 0.01)
    expect(formatUsd(0.004)).toBe('moins d’un centime')
    expect(formatUsd(0)).toBe('0,00 $')
  })

  it('convertit les erreurs du SDK', () => {
    expect(toAiError(new Anthropic.APIConnectionError({ message: 'hors ligne' })).kind).toBe('offline')
    expect(toAiError(new Anthropic.AuthenticationError(401, undefined, 'clé', new Headers())).kind).toBe('badKey')
    expect(toAiError(new Anthropic.RateLimitError(429, undefined, 'limite', new Headers())).kind).toBe('rateLimited')
    expect(toAiError(new Anthropic.APIError(402, undefined, 'crédit', new Headers())).kind).toBe('noCredit')
    expect(toAiError(new Anthropic.BadRequestError(400, { error: { type: 'billing_error' } }, 'crédit', new Headers())).kind).toBe('noCredit')
    expect(toAiError(new Error('autre')).kind).toBe('unavailable')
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
