import type { AiConnector, Conversation } from './types'

/**
 * Connecteur réel chargé à la demande : le SDK n'alourdit le démarrage que si le mode IA sert.
 */
export const lazyAnthropic: AiConnector = (config) => {
  const loading = import('./client').then(({ createAnthropicAi }) => createAnthropicAi(config))
  return {
    test: () => loading.then((ai) => ai.test()),
    judge: (request) => loading.then((ai) => ai.judge(request)),
    converse: (setup): Conversation => {
      const conversation = loading.then((ai) => ai.converse(setup))
      return {
        send: (text) => conversation.then((c) => c.send(text)),
        debrief: (transcript) => conversation.then((c) => c.debrief(transcript)),
      }
    },
  }
}
