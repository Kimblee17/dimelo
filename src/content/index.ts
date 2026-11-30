import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import verbsJson from './verbs.json'
import { validateItems, validateVerbs } from './validate'
import { interleave, TENSES, verbItems } from './verbs'
import type { Content, Item, Stage } from './types'

/**
 * Valide et assemble le contenu. Les items de conjugaison (un par verbe et par temps) sont
 * intercalés parmi les items de leur étape, dans l'ordre des étapes.
 */
export function buildContent(stages: Stage[], rawItems: unknown[], rawVerbs: unknown[] = []): { content: Content; errors: string[] } {
  const { items, errors } = validateItems(rawItems)
  const validated = validateVerbs(rawVerbs)
  errors.push(...validated.errors)
  const order = new Map(stages.map((s) => [s.id, s.order]))
  const known = <T extends { id: string; stageId: string }>(entry: T) => {
    if (order.has(entry.stageId)) return true
    errors.push(`${entry.id} : étape inconnue "${entry.stageId}"`)
    return false
  }
  const verbs = validated.verbs.filter(known)
  const words = items.filter(known)
  const sortedStages = [...stages].sort((a, b) => a.order - b.order)
  const ordered: Item[] = sortedStages.flatMap((stage) =>
    interleave(
      words.filter((item) => item.stageId === stage.id),
      // Les temps dans l'ordre du voyage : tous les verbes au présent d'abord (tri stable).
      verbs
        .filter((verb) => verb.stageId === stage.id)
        .flatMap(verbItems)
        .sort((a, b) => TENSES.indexOf(a.verb!.tense) - TENSES.indexOf(b.verb!.tense)),
    ),
  )
  return {
    content: {
      stages: sortedStages,
      items: ordered,
      itemsById: new Map(ordered.map((i) => [i.id, i])),
      verbsById: new Map(verbs.map((v) => [v.id, v])),
    },
    errors,
  }
}

export function loadContent(): Content {
  const { content, errors } = buildContent(stagesJson as Stage[], [...madridJson], [...verbsJson])
  for (const error of errors) console.warn(`[contenu] ${error}`)
  return content
}
