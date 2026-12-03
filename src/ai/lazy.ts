import { AiError, type AiConnector, type AiService, type Conversation } from './types'

/**
 * Connecteur réel chargé à la demande : le SDK n'est téléchargé qu'à la première requête. Un échec
 * de chargement devient une `AiError` et n'est pas mémorisé : la requête suivante réessaie.
 */
export const lazyAnthropic: AiConnector = (config) => {
  let loading: Promise<AiService> | undefined
  const load = () =>
    (loading ??= import('./client')
      .then(({ createAnthropicAi }) => createAnthropicAi(config))
      .catch(() => {
        loading = undefined
        throw new AiError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'unavailable', 'chargement du SDK')
      }))
  return {
    test: () => load().then((ai) => ai.test()),
    judge: (request, signal) => load().then((ai) => ai.judge(request, signal)),
    converse: (setup): Conversation => {
      // La conversation (et son historique) n'est créée qu'une fois, au premier envoi.
      let conversation: Promise<Conversation> | undefined
      const get = () =>
        (conversation ??= load().then(
          (ai) => ai.converse(setup),
          (error: unknown) => {
            conversation = undefined
            throw error
          },
        ))
      return {
        send: (text, signal) => get().then((c) => c.send(text, signal)),
        debrief: (transcript, signal) => get().then((c) => c.debrief(transcript, signal)),
      }
    },
  }
}
