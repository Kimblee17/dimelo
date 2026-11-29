import type { ExerciseType, HintLevel, Outcome, RatingValue } from '../shared/types'

/** Durées par défaut d'un exercice, en millisecondes (spec § 4). */
export const DEFAULT_MS: Record<ExerciseType, number> = {
  word: 8_000,
  cloze: 10_000,
  conjugation: 7_000,
  sentence: 25_000,
  situation: 30_000,
  burst: 45_000,
}

const MIN_SAMPLES = 10
const WINDOW = 20

export function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

/**
 * Temps de référence d'un type d'exercice : médiane des 20 dernières réponses justes
 * (les plus récentes en premier), ou la durée par défaut s'il y en a moins de 10.
 */
export function referenceMs(exercise: ExerciseType, recentCorrectMs: number[]): number {
  if (recentCorrectMs.length < MIN_SAMPLES) return DEFAULT_MS[exercise]
  return medianOf(recentCorrectMs.slice(0, WINDOW))
}

export interface RatingInput {
  outcome: Outcome
  ms: number
  hint: HintLevel
  referenceMs: number
}

/** Note FSRS déduite automatiquement de la réponse (spec § 5.1). */
export function deduceRating({ outcome, ms, hint, referenceMs }: RatingInput): RatingValue {
  if (outcome === 'wrong' || outcome === 'skipped') return 1
  if (outcome === 'self-hard' || outcome === 'typo' || outcome === 'article' || hint > 0) return 2
  if (ms > 1.5 * referenceMs) return 2
  if (outcome === 'self-good') return 3
  if (ms < 0.6 * referenceMs) return 4
  return 3
}
