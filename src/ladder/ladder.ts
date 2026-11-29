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
  if (!item.cloze?.length) return 1
  if (!item.sentences?.length) return 2
  if (!item.situations?.length) return 3
  return 4
}

export function exerciseForLevel(level: LadderLevel): ExerciseType {
  return EXERCISE_BY_LEVEL[level]
}

/** Montée après 2 Good/Easy consécutifs, descente sur Again, Hard remet la série à zéro. */
export function applyRating(state: LadderState, rating: RatingValue, maxLevel: LadderLevel): LadderState {
  if (rating === 1) {
    return { ladder: Math.max(1, state.ladder - 1) as LadderLevel, streakAtLevel: 0 }
  }
  if (rating === 2) return { ladder: state.ladder, streakAtLevel: 0 }
  const streak = state.streakAtLevel + 1
  if (streak >= 2 && state.ladder < maxLevel) {
    return { ladder: (state.ladder + 1) as LadderLevel, streakAtLevel: 0 }
  }
  return { ladder: state.ladder, streakAtLevel: streak }
}

export function isMastered(state: LadderState, maxLevel: LadderLevel, stabilityDays: number): boolean {
  return state.ladder >= maxLevel && stabilityDays >= MASTERED_STABILITY_DAYS
}
