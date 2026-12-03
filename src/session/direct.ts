import { B1_TENSES } from '../content/verbs'
import type { Item, StageId } from '../content/types'

/**
 * Items proposés en rappel direct, sans découverte : ceux des étapes validées par le test de
 * positionnement. Les conjugaisons des temps de la saison 2 en sont exclues, même pour un verbe
 * de la saison 1 : le test ne les a jamais couvertes, elles passent toujours par la découverte.
 */
export function directRecallIds(newItemIds: string[], placedStages: ReadonlySet<StageId>, itemsById: ReadonlyMap<string, Item>): Set<string> {
  return new Set(
    newItemIds.filter((id) => {
      const item = itemsById.get(id)!
      return placedStages.has(item.stageId) && !(item.verb !== undefined && B1_TENSES.has(item.verb.tense))
    }),
  )
}
