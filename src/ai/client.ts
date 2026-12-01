import Anthropic from '@anthropic-ai/sdk'
import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages'
import { MODEL_IDS } from './cost'
import { DEBRIEF_SCHEMA, parseDebrief, parseTurn, parseVerdict, TURN_SCHEMA, VERDICT_SCHEMA } from './parse'
import { conversationSystem, DEBRIEF_SYSTEM, debriefPrompt, JUDGE_SYSTEM, judgePrompt } from './prompts'
import { AiError, type AiConnector, type AiErrorKind } from './types'

/** Délai de la correction fine : au-delà, l'utilisateur juge lui-même (design M7 § 4). */
export const JUDGE_TIMEOUT_MS = 10_000
const CONVERSATION_TIMEOUT_MS = 45_000
const MAX_TOKENS = 8_000

/** Erreur du SDK → cas compris par l'interface. */
export function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new AiError('unavailable')
  if (error instanceof Anthropic.APIConnectionError) return new AiError('offline')
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return new AiError('badKey')
  if (error instanceof Anthropic.RateLimitError) return new AiError('rateLimited')
  if (error instanceof Anthropic.APIError) {
    // Crédit épuisé : statut 402, ou type d'erreur « billing_error » dans le corps de la réponse.
    const body = error.error as { error?: { type?: string } } | undefined
    if (error.status === 402 || body?.error?.type === 'billing_error') return new AiError('noCredit')
  }
  return new AiError('unavailable')
}

/** Client réel : SDK officiel appelé depuis le navigateur avec la clé de l'utilisateur (spec § 11). */
export const createAnthropicAi: AiConnector = ({ apiKey, model, onUsage }) => {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 })

  async function ask(options: {
    system: string
    messages: BetaMessageParam[]
    schema: Record<string, unknown>
    timeoutMs: number
    maxRetries?: number
  }): Promise<string> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('offline')
    let response
    try {
      response = await client.beta.messages.create(
        {
          model: MODEL_IDS[model],
          max_tokens: MAX_TOKENS,
          system: options.system,
          messages: options.messages,
          output_config: { effort: 'low', format: { type: 'json_schema', schema: options.schema } },
          cache_control: { type: 'ephemeral' },
          // En cas de refus du modèle, l'API relance la demande sur un autre modèle (Opus seulement).
          ...(model === 'opus' && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
        },
        { timeout: options.timeoutMs, ...(options.maxRetries !== undefined && { maxRetries: options.maxRetries }) },
      )
    } catch (error) {
      throw toAiError(error)
    }
    const usage = response.usage
    onUsage({
      input: usage.input_tokens,
      output: usage.output_tokens,
      cacheWrite: usage.cache_creation_input_tokens ?? 0,
      cacheRead: usage.cache_read_input_tokens ?? 0,
    })
    if (response.stop_reason === 'refusal') throw new AiError('refusal')
    if (response.stop_reason === 'max_tokens') throw new AiError('invalidOutput')
    return response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('')
  }

  /** Une nouvelle tentative si la sortie est illisible (design M7 § 7). */
  async function askTwice<T>(request: () => Promise<string>, parse: (text: string) => T): Promise<T> {
    try {
      return parse(await request())
    } catch (error) {
      if (!(error instanceof AiError) || error.kind !== ('invalidOutput' satisfies AiErrorKind)) throw error
      return parse(await request())
    }
  }

  return {
    async test() {
      await ask({
        system: 'Réponds avec un objet JSON.',
        messages: [{ role: 'user', content: 'Dis « hola » dans replyEs.' }],
        schema: TURN_SCHEMA,
        timeoutMs: 20_000,
      })
    },

    judge(request) {
      return askTwice(
        () =>
          ask({
            system: JUDGE_SYSTEM,
            messages: [{ role: 'user', content: judgePrompt(request) }],
            schema: VERDICT_SCHEMA,
            timeoutMs: JUDGE_TIMEOUT_MS,
            maxRetries: 0,
          }),
        parseVerdict,
      )
    },

    converse(setup) {
      const system = conversationSystem(setup)
      const stepIds = setup.mission.steps.map((step) => step.id)
      // Historique envoyé à l'API : répliques de l'utilisateur et réponses JSON du personnage.
      const messages: BetaMessageParam[] = []
      return {
        async send(text) {
          messages.push({ role: 'user', content: text })
          try {
            let raw = ''
            const turn = await askTwice(
              async () => (raw = await ask({ system, messages, schema: TURN_SCHEMA, timeoutMs: CONVERSATION_TIMEOUT_MS })),
              (value) => parseTurn(value, stepIds),
            )
            messages.push({ role: 'assistant', content: raw })
            return turn
          } catch (error) {
            messages.pop()
            throw error
          }
        },
        debrief(transcript) {
          const wordIds = setup.words.map((word) => word.id)
          return askTwice(
            () =>
              ask({
                system: DEBRIEF_SYSTEM,
                messages: [{ role: 'user', content: debriefPrompt(setup, transcript) }],
                schema: DEBRIEF_SCHEMA,
                timeoutMs: CONVERSATION_TIMEOUT_MS,
              }),
            (value) => parseDebrief(value, wordIds),
          )
        },
      }
    },
  }
}
