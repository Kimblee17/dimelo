import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import { validateItems } from './validate'
import type { Content, Stage } from './types'

export function buildContent(stages: Stage[], rawItems: unknown[]): { content: Content; errors: string[] } {
  const { items, errors } = validateItems(rawItems)
  const order = new Map(stages.map((s) => [s.id, s.order]))
  const known = items.filter((item) => {
    if (order.has(item.stageId)) return true
    errors.push(`${item.id} : étape inconnue "${item.stageId}"`)
    return false
  })
  // Tri stable : ordre des étapes, puis ordre des fichiers.
  known.sort((a, b) => (order.get(a.stageId) ?? 0) - (order.get(b.stageId) ?? 0))
  const sortedStages = [...stages].sort((a, b) => a.order - b.order)
  return {
    content: { stages: sortedStages, items: known, itemsById: new Map(known.map((i) => [i.id, i])) },
    errors,
  }
}

export function loadContent(): Content {
  const { content, errors } = buildContent(stagesJson as Stage[], [...madridJson])
  for (const error of errors) console.warn(`[contenu] ${error}`)
  return content
}
