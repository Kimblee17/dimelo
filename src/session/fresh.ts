import { mixWithCarnet } from '../content/carnet'
import type { Tense } from '../content/types'
import { TENSES } from '../content/verbs'

export interface FreshItem {
  stageId: string
  verb?: { tense: Tense }
}

/** Alterne deux listes (a, x, b, y…), puis ajoute ce qui reste de la plus longue. */
function alternate<T>(first: T[], second: T[]): T[] {
  const out: T[] = []
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    if (i < first.length) out.push(first[i])
    if (i < second.length) out.push(second[i])
  }
  return out
}

/**
 * Ordre des nouveautés (spec § 5.3, étape 3) : l'étape en cours d'abord, puis les autres étapes
 * débloquées, dans l'ordre du voyage. Les conjugaisons des étapes passées (celles qu'ouvre un
 * nouveau temps, comme l'imparfait à Oviedo) ont une place sur trois, sinon elles attendraient
 * que l'étape en cours soit épuisée, ce qui n'arrive presque jamais puisque sa scène s'ouvre
 * avant : elles vont par temps, dans l'ordre du voyage. « Mon carnet » garde au plus une place
 * sur trois tant que le voyage a des nouveautés (spec M6 § 3).
 *
 * @param journey nouveautés du voyage, dans l'ordre du contenu
 * @param carnet nouveautés de « Mon carnet », dans l'ordre voulu
 */
export function orderNewItems<T extends FreshItem>(journey: T[], carnet: T[], currentStageId: string): T[] {
  const current = journey.filter((item) => item.stageId === currentStageId)
  const past = journey.filter((item) => item.stageId !== currentStageId)
  const pastConjugations = past
    .filter((item) => item.verb !== undefined)
    // Tri stable : à temps égal, l'ordre du voyage est gardé.
    .sort((a, b) => TENSES.indexOf(a.verb!.tense) - TENSES.indexOf(b.verb!.tense))
  const main = [...current, ...past.filter((item) => item.verb === undefined)]
  return mixWithCarnet(alternate(main, pastConjugations), carnet)
}
