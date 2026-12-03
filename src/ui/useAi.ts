import { useEffect, useState } from 'react'
import type { Engine } from '../app/engine'
import { costOf } from '../ai/cost'
import type { AiConnector, AiErrorKind, AiService } from '../ai/types'

/** Messages d'erreur du mode IA, en français (design M7 § 7). */
export const AI_ERRORS: Record<AiErrorKind, string> = {
  offline: 'Pas de connexion internet.',
  badKey: 'Clé refusée : vérifie-la dans les réglages.',
  noCredit: 'Crédit épuisé sur ton compte Anthropic.',
  rateLimited: 'Trop de demandes d’un coup : réessaie dans un instant.',
  refusal: 'L’IA n’a pas pu répondre à ce message.',
  unavailable: 'L’IA ne répond pas pour l’instant.',
  invalidOutput: 'Réponse de l’IA illisible.',
}

/**
 * Service d'IA prêt à l'emploi pour un écran, si une clé est enregistrée : chaque requête ajoute
 * sa dépense estimée au cumul. `undefined` sans clé, ou tant que la clé n'est pas lue.
 */
export function useAi(engine: Engine, connect: AiConnector | undefined): { loaded: boolean; ai?: AiService } {
  const [state, setState] = useState<{ loaded: boolean; ai?: AiService }>({ loaded: connect === undefined })

  useEffect(() => {
    if (!connect) return
    let active = true
    Promise.all([engine.apiKey(), engine.getSettings()])
      .then(([apiKey, settings]) => {
        if (!active) return
        if (!apiKey) return setState({ loaded: true })
        const model = settings.aiModel
        const ai = connect({
          apiKey,
          model,
          onUsage: (usage) => void engine.addAiSpend(costOf(usage, model), new Date()).catch(() => {}),
        })
        setState({ loaded: true, ai })
      })
      .catch(() => {
        if (active) setState({ loaded: true })
      })
    return () => {
      active = false
    }
  }, [engine, connect])

  return state
}
