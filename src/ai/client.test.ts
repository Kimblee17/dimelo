import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it, vi } from 'vitest'
import { loadContent } from '../content'
import { createAnthropicAi, toAiError, type MakeClient } from './client'
import { MODEL_IDS } from './cost'
import type { AiModel } from '../storage/db'
import { AiError, type ConversationSetup } from './types'

const content = loadContent()
const setup: ConversationSetup = {
  mission: content.missionsByStage.get('valencia')!,
  stage: content.stages.find((s) => s.id === 'valencia')!,
  words: [],
}

const usage = { input_tokens: 100, output_tokens: 10, cache_creation_input_tokens: 5, cache_read_input_tokens: 50 }
const reply = (text: string, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'text', text }], usage })
const TURN = '{"replyEs":"Hola","stepsDone":[],"missionComplete":false}'

/** Client réel branché sur un SDK simulé : `create` renvoie les réponses scriptées, dans l'ordre. */
function setupAi(model: AiModel, ...responses: unknown[]) {
  const create = vi.fn()
  for (const response of responses) {
    if (response instanceof Error) create.mockRejectedValueOnce(response)
    else create.mockResolvedValueOnce(response)
  }
  const onUsage = vi.fn()
  const makeClient = vi.fn(() => ({ beta: { messages: { create } } })) as unknown as MakeClient
  const ai = createAnthropicAi({ apiKey: 'sk-ant-test', model, onUsage }, makeClient)
  return { ai, create, onUsage, makeClient }
}

describe('client réel — requêtes', () => {
  it('Opus : repli côté serveur, sortie structurée, cache', async () => {
    const { ai, create, onUsage } = setupAi('opus', reply(TURN))
    await ai.test()
    const [body, options] = create.mock.calls[0]
    expect(body).toMatchObject({
      model: MODEL_IDS.opus,
      output_config: { effort: 'low', format: { type: 'json_schema' } },
      cache_control: { type: 'ephemeral' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    expect(options).toMatchObject({ timeout: expect.any(Number) })
    expect(onUsage).toHaveBeenCalledWith({ input: 100, output: 10, cacheWrite: 5, cacheRead: 50 })
  })

  it('Haiku : ni repli ni bêta', async () => {
    const { ai, create } = setupAi('haiku', reply(TURN))
    await ai.test()
    const [body] = create.mock.calls[0]
    expect(body.model).toBe(MODEL_IDS.haiku)
    expect(body).not.toHaveProperty('betas')
    expect(body).not.toHaveProperty('fallbacks')
  })

  it('refus : erreur `refusal`, dépense comptée, sans nouvelle tentative', async () => {
    const { ai, create, onUsage } = setupAi('opus', reply('', 'refusal'))
    await expect(ai.judge({ taskFr: 'x', answer: 'y', model: 'z' })).rejects.toMatchObject({ kind: 'refusal' })
    expect(create).toHaveBeenCalledTimes(1)
    expect(onUsage).toHaveBeenCalledTimes(1)
  })

  it('réponse tronquée (stop_reason ≠ end_turn) : `unavailable`, sans nouvelle tentative', async () => {
    const { ai, create } = setupAi('opus', reply('{"verdict":', 'max_tokens'))
    await expect(ai.judge({ taskFr: 'x', answer: 'y', model: 'z' })).rejects.toMatchObject({ kind: 'unavailable' })
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('sortie illisible : une seule nouvelle tentative, chaque requête comptée', async () => {
    const { ai, create, onUsage } = setupAi('opus', reply('pas du JSON'), reply('{"verdict":"correct"}'))
    await expect(ai.judge({ taskFr: 'x', answer: 'y', model: 'z' })).resolves.toEqual({ verdict: 'correct' })
    expect(create).toHaveBeenCalledTimes(2)
    expect(onUsage).toHaveBeenCalledTimes(2)

    const twice = setupAi('opus', reply('pas du JSON'), reply('toujours pas'), reply('{"verdict":"correct"}'))
    await expect(twice.ai.judge({ taskFr: 'x', answer: 'y', model: 'z' })).rejects.toMatchObject({ kind: 'invalidOutput' })
    expect(twice.create).toHaveBeenCalledTimes(2)
  })

  it('jugement et conversation : pas de relance du SDK, signal transmis', async () => {
    const controller = new AbortController()
    const { ai, create } = setupAi('opus', reply('{"verdict":"correct"}'), reply(TURN))
    await ai.judge({ taskFr: 'x', answer: 'y', model: 'z' }, controller.signal)
    await ai.converse(setup).send('Hola', controller.signal)
    for (const [, options] of create.mock.calls) expect(options).toMatchObject({ maxRetries: 0, signal: controller.signal })
  })
})

describe('client réel — historique de conversation', () => {
  it('réponse brute ajoutée après un succès, une seule fois après une nouvelle tentative', async () => {
    const { ai, create } = setupAi('opus', reply('illisible'), reply(TURN), reply(TURN))
    const conversation = ai.converse(setup)
    await conversation.send('Hola')
    await conversation.send('Una paella')
    expect(create).toHaveBeenCalledTimes(3)
    expect(create.mock.calls[2][0].messages).toEqual([
      { role: 'user', content: 'Hola' },
      { role: 'assistant', content: TURN },
      { role: 'user', content: 'Una paella' },
    ])
  })

  it('réplique retirée après un échec : le second envoi ne la renvoie pas', async () => {
    const { ai, create } = setupAi('opus', new Anthropic.APIConnectionError({ message: 'réseau' }), reply(TURN))
    const conversation = ai.converse(setup)
    await expect(conversation.send('Hola')).rejects.toMatchObject({ kind: 'offline' })
    await conversation.send('Buenas')
    expect(create.mock.calls[1][0].messages).toEqual([{ role: 'user', content: 'Buenas' }])
  })
})

describe('toAiError', () => {
  const headers = new Headers()
  it('convertit les erreurs du SDK', () => {
    expect(toAiError(new Anthropic.APIConnectionError({ message: 'hors ligne' })).kind).toBe('offline')
    expect(toAiError(new Anthropic.AuthenticationError(401, undefined, 'clé', headers)).kind).toBe('badKey')
    expect(toAiError(new Anthropic.RateLimitError(429, undefined, 'limite', headers)).kind).toBe('rateLimited')
    expect(toAiError(new Anthropic.APIError(402, undefined, 'crédit', headers)).kind).toBe('noCredit')
    expect(toAiError(new Anthropic.BadRequestError(400, { error: { type: 'billing_error' } }, 'crédit', headers)).kind).toBe('noCredit')
    expect(toAiError(new Error('autre')).kind).toBe('unavailable')
  })

  it('crédit épuisé en 400 et plafond de dépense en 429 : `noCredit`', () => {
    const credit = { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }
    expect(toAiError(new Anthropic.BadRequestError(400, credit, 'crédit', headers)).kind).toBe('noCredit')
    const spend = { error: { type: 'rate_limit_error', message: 'limit', details: { error_code: 'enforced_spend_limit_reached' } } }
    expect(toAiError(new Anthropic.RateLimitError(429, spend, 'plafond', headers)).kind).toBe('noCredit')
  })

  it('garde le statut et le message de l’API en détail', () => {
    const error = toAiError(new Anthropic.BadRequestError(400, { error: { type: 'invalid_request_error', message: 'unknown beta' } }, 'x', headers))
    expect(error).toBeInstanceOf(AiError)
    expect(error.kind).toBe('unavailable')
    expect(error.detail).toBe('400 unknown beta')
  })
})
