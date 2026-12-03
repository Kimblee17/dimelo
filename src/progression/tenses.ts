import type { StageId, Tense } from '../content/types'

/** Étape du voyage qui introduit chaque temps (spec § 6). */
export const TENSE_STAGE: Record<Tense, StageId> = {
  presente: 'madrid',
  perfecto: 'salamanca',
  indefinido: 'malaga',
  imperfecto: 'oviedo',
  futuro: 'pamplona',
  condicional: 'palma',
  subjuntivo: 'santander',
}

/** Une conjugaison n'est demandée que si son temps a été introduit par une étape débloquée (spec § 5.7). */
export function unlockedTenses(unlockedStages: ReadonlySet<StageId>): Set<Tense> {
  const tenses = Object.keys(TENSE_STAGE) as Tense[]
  return new Set(tenses.filter((tense) => unlockedStages.has(TENSE_STAGE[tense])))
}
