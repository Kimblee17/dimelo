import type { Item } from '../content/types'
import type { ExerciseType, RatingValue } from '../shared/types'

export type LadderLevel = 1 | 2 | 3 | 4

export interface LadderState {
  ladder: LadderLevel
  streakAtLevel: number
}

const EXERCISE_BY_LEVEL: Record<LadderLevel, ExerciseType> = {
  1: 'word',
  2: 'cloze',
  3: 'sentence',
  4: 'situation',
}

const MASTERED_STABILITY_DAYS = 21

/** Dernier palier pour lequel l'item a du contenu, sans trou (spec § 5.2). */
export function maxLevelFor(item: Item): LadderLevel {
  // Les items verbe n'ont qu'un exercice, la conjugaison (spec § 5.2).
  if (item.kind === 'verb' || !item.cloze?.length) return 1
  if (!item.sentences?.length) return 2
  if (!item.situations?.length) return 3
  return 4
}

export function exerciseForLevel(level: LadderLevel): ExerciseType {
  return EXERCISE_BY_LEVEL[level]
}

/** Exercice d'un item à un palier : un item verbe est toujours interrogé en conjugaison. */
export function exerciseFor(item: Item, level: LadderLevel): ExerciseType {
  return item.kind === 'verb' ? 'conjugation' : EXERCISE_BY_LEVEL[level]
}

/** Palier d'un type d'exercice ; `undefined` pour les exercices hors paliers (conjugaison, rafale). */
export function levelOfExercise(exercise: ExerciseType): LadderLevel | undefined {
  const levels: LadderLevel[] = [1, 2, 3, 4]
  return levels.find((level) => EXERCISE_BY_LEVEL[level] === exercise)
}

export interface AskOptions {
  /** Rampe de démarrage (spec § 5.5) : exercices « mot » et « phrase à trous » seulement. */
  ramp: boolean
  /** Session allégée (spec § 5.6) : paliers 3 et 4 interrogés avec l'exercice du palier inférieur. */
  light: boolean
}

/** Palier auquel l'item est interrogé dans cette session. */
export function askedLevel(ladder: LadderLevel, maxLevel: LadderLevel, { ramp, light }: AskOptions): LadderLevel {
  let level = Math.min(ladder, maxLevel)
  if (light && level >= 3) level -= 1
  if (ramp) level = Math.min(level, 2)
  return level as LadderLevel
}

/**
 * Montée après 2 Good/Easy consécutifs, descente sur Again, Hard remet la série à zéro.
 * `canClimb` vaut faux quand l'item a été interrogé sous son palier : la réponse ne le fait pas monter.
 */
export function applyRating(state: LadderState, rating: RatingValue, maxLevel: LadderLevel, canClimb = true): LadderState {
  if (rating === 1) {
    return { ladder: Math.max(1, state.ladder - 1) as LadderLevel, streakAtLevel: 0 }
  }
  if (rating === 2) return { ladder: state.ladder, streakAtLevel: 0 }
  if (!canClimb) return { ladder: state.ladder, streakAtLevel: state.streakAtLevel }
  const streak = state.streakAtLevel + 1
  if (streak >= 2 && state.ladder < maxLevel) {
    return { ladder: (state.ladder + 1) as LadderLevel, streakAtLevel: 0 }
  }
  return { ladder: state.ladder, streakAtLevel: streak }
}

export function isMastered(state: LadderState, maxLevel: LadderLevel, stabilityDays: number): boolean {
  return state.ladder >= maxLevel && stabilityDays >= MASTERED_STABILITY_DAYS
}
