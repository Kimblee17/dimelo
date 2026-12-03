import { normalize, stripAccents } from '../checker/normalize'
import { AiError, type AiConnector, type AiErrorKind, type AiService } from './types'

export interface FakeAiOptions {
  /** Attente simulée avant chaque réponse. */
  delayMs?: number
  /** Toutes les requêtes échouent avec ce cas. */
  failWith?: AiErrorKind
}

const REPLIES = ['¡Muy bien! ¿Y qué más?', 'Vale, entiendo. ¿Algo más?', '¡Perfecto! Cuéntame un poco más.']

const plain = (text: string) => stripAccents(normalize(text))

/**
 * Fausse IA scriptée, sans réseau ni coût : pour les tests et, en développement seulement, pour
 * vérifier l'interface (`?ia=fausse`). Chaque réplique coche le sous-objectif suivant ; le bilan
 * compte comme employés les mots présents dans les répliques de l'utilisateur.
 */
export function createFakeAi(options: FakeAiOptions = {}): AiService {
  const wait = async (signal?: AbortSignal) => {
    if (options.delayMs) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, options.delayMs)
        signal?.addEventListener('abort', () => {
          clearTimeout(timer)
          reject(new AiError('unavailable', 'annulé'))
        })
      })
    }
    if (signal?.aborted) throw new AiError('unavailable', 'annulé')
    if (options.failWith) throw new AiError(options.failWith)
  }
  return {
    async test() {
      await wait()
    },
    async judge(request, signal) {
      await wait(signal)
      if (plain(request.answer) === plain(request.model)) return { verdict: 'correct' }
      return { verdict: 'acceptable', correction: request.model, explicationFr: 'Le sens y est ; voici la tournure la plus naturelle.' }
    },
    converse(setup) {
      let turns = 0
      const done = new Set<string>()
      return {
        async send(text, signal) {
          await wait(signal)
          turns += 1
          const next = setup.mission.steps.find((step) => !done.has(step.id))
          if (next && text.trim() !== '') done.add(next.id)
          const missionComplete = done.size === setup.mission.steps.length
          return {
            replyEs: missionComplete ? '¡Genial! Ha sido un placer. ¡Hasta luego!' : REPLIES[(turns - 1) % REPLIES.length],
            stepsDone: next && done.has(next.id) ? [next.id] : [],
            missionComplete,
          }
        },
        async debrief(transcript, signal) {
          await wait(signal)
          const said = plain(transcript.filter((line) => line.speaker === 'learner').map((line) => line.text).join(' '))
          const used = setup.words.filter((word) => said.includes(plain(word.es).replace(/^(el|la|los|las|un|una) /, ''))).map((w) => w.id)
          const first = transcript.find((line) => line.speaker === 'learner')
          return {
            used,
            missed: [],
            corrections: first ? [{ learnerEs: first.text, betterEs: `${first.text.replace(/[.!?]*$/, '')}.`, whyFr: 'Pense au point final.' }] : [],
          }
        },
      }
    },
  }
}

/** Connecteur qui renvoie toujours la fausse IA (la clé et le modèle sont ignorés). */
export const fakeConnector =
  (options: FakeAiOptions = {}): AiConnector =>
  ({ onUsage }) => {
    const ai = createFakeAi(options)
    const counted = <T>(promise: Promise<T>) =>
      promise.then((value) => {
        onUsage({ input: 1_000, output: 100, cacheWrite: 0, cacheRead: 0 })
        return value
      })
    return {
      test: () => counted(ai.test()),
      judge: (request, signal) => counted(ai.judge(request, signal)),
      converse: (setup) => {
        const conversation = ai.converse(setup)
        return {
          send: (text, signal) => counted(conversation.send(text, signal)),
          debrief: (transcript, signal) => counted(conversation.debrief(transcript, signal)),
        }
      },
    }
  }
