import Anthropic, { type ClientOptions } from '@anthropic-ai/sdk'
import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages'
import { MODEL_IDS } from './cost'
import { DEBRIEF_SCHEMA, parseDebrief, parseTurn, parseVerdict, TURN_SCHEMA, VERDICT_SCHEMA } from './parse'
import { conversationSystem, debriefPrompt, debriefSystem, judgePrompt, judgeSystem } from './prompts'
import { AiError, type AiConfig, type AiErrorKind, type AiService } from './types'

/** Délai de la correction fine : au-delà, l'utilisateur juge lui-même (design M7 § 4). */
export const JUDGE_TIMEOUT_MS = 10_000
/** Répliques courtes à effort `low` : 30 s suffisent, sans nouvelle tentative (« Terminer » reste possible). */
const CONVERSATION_TIMEOUT_MS = 30_000
const MAX_TOKENS = 8_000

interface ApiErrorBody {
  error?: { type?: string; message?: string; details?: { error_code?: string } }
}

/** Erreur du SDK → cas compris par l'interface, avec le statut et le message de l'API en détail. */
export function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new AiError('unavailable', 'délai dépassé')
  if (error instanceof Anthropic.APIConnectionError) return new AiError('offline')
  if (error instanceof Anthropic.APIError) {
    const inner = (error.error as ApiErrorBody | undefined)?.error
    const detail = [error.status, inner?.message ?? error.message].filter(Boolean).join(' ')
    // Crédit épuisé ou plafond de dépense, à tester avant le 429 générique. Sans crédit, l'API
    // répond souvent par un 400 dont seul le message le dit (« Your credit balance is too low… ») :
    // le test sur le texte est voulu, faute de code d'erreur dédié.
    if (
      error.status === 402 ||
      inner?.type === 'billing_error' ||
      /credit balance/i.test(inner?.message ?? '') ||
      inner?.details?.error_code === 'enforced_spend_limit_reached'
    ) {
      return new AiError('noCredit', detail)
    }
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return new AiError('badKey', detail)
    if (error instanceof Anthropic.RateLimitError) return new AiError('rateLimited', detail)
    return new AiError('unavailable', detail || undefined)
  }
  return new AiError('unavailable')
}

/** Ce que le client réel utilise du SDK : remplaçable dans les tests. */
export type MakeClient = (options: ClientOptions) => Pick<Anthropic, 'beta'>

const defaultClient: MakeClient = (options) => new Anthropic(options)

/** Client réel : SDK officiel appelé depuis le navigateur avec la clé de l'utilisateur (spec § 11). */
export function createAnthropicAi({ apiKey, model, onUsage }: AiConfig, makeClient: MakeClient = defaultClient): AiService {
  const client = makeClient({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 })

  async function ask(options: {
    system: string
    messages: BetaMessageParam[]
    schema: Record<string, unknown>
    timeoutMs: number
    maxRetries?: number
    signal?: AbortSignal
  }): Promise<string> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('offline')
    let response
    try {
      response = await client.beta.messages.create(
        {
          model: MODEL_IDS[model],
          max_tokens: MAX_TOKENS,
          system: options.system,
          // Copie : l'historique de la conversation change après l'appel.
          messages: [...options.messages],
          output_config: { effort: 'low', format: { type: 'json_schema', schema: options.schema } },
          cache_control: { type: 'ephemeral' },
          // En cas de refus du modèle, l'API relance la demande sur un autre modèle (Opus seulement).
          ...(model === 'opus' && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
        },
        {
          timeout: options.timeoutMs,
          ...(options.maxRetries !== undefined && { maxRetries: options.maxRetries }),
          ...(options.signal && { signal: options.signal }),
        },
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
    // Réponse tronquée ou interrompue (max_tokens, fenêtre de contexte…) : la relancer telle quelle
    // donnerait le même résultat, d'où `unavailable` (pas de nouvelle tentative).
    if (response.stop_reason !== 'end_turn') throw new AiError('unavailable', `stop_reason ${response.stop_reason}`)
    return response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('')
  }

  /** Une nouvelle tentative si la sortie est illisible (design M7 § 7), jamais après une annulation. */
  async function askTwice<T>(request: () => Promise<string>, parse: (text: string) => T, signal?: AbortSignal): Promise<T> {
    try {
      return parse(await request())
    } catch (error) {
      if (signal?.aborted || !(error instanceof AiError) || error.kind !== ('invalidOutput' satisfies AiErrorKind)) throw error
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

    judge(request, signal) {
      return askTwice(
        () =>
          ask({
            system: judgeSystem(request),
            messages: [{ role: 'user', content: judgePrompt(request) }],
            schema: VERDICT_SCHEMA,
            timeoutMs: JUDGE_TIMEOUT_MS,
            maxRetries: 0,
            signal,
          }),
        parseVerdict,
        signal,
      )
    },

    converse(setup) {
      const system = conversationSystem(setup)
      const stepIds = setup.mission.steps.map((step) => step.id)
      // Historique envoyé à l'API : répliques de l'utilisateur et réponses JSON du personnage.
      const messages: BetaMessageParam[] = []
      return {
        async send(text, signal) {
          messages.push({ role: 'user', content: text })
          try {
            let raw = ''
            const turn = await askTwice(
              async () =>
                (raw = await ask({ system, messages, schema: TURN_SCHEMA, timeoutMs: CONVERSATION_TIMEOUT_MS, maxRetries: 0, signal })),
              (value) => parseTurn(value, stepIds),
              signal,
            )
            messages.push({ role: 'assistant', content: raw })
            return turn
          } catch (error) {
            messages.pop()
            throw error
          }
        },
        debrief(transcript, signal) {
          const wordIds = setup.words.map((word) => word.id)
          return askTwice(
            () =>
              ask({
                system: debriefSystem(setup),
                messages: [{ role: 'user', content: debriefPrompt(setup, transcript) }],
                schema: DEBRIEF_SCHEMA,
                timeoutMs: CONVERSATION_TIMEOUT_MS,
                maxRetries: 0,
                signal,
              }),
            (value) => parseDebrief(value, wordIds),
            signal,
          )
        },
      }
    },
  }
}
