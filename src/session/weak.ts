import type { RatingValue } from '../shared/types'

/** Points faibles (spec § 5.3, étape 4). */
export interface TaggedAnswer {
  tags: string[]
  rating: RatingValue
}

export const WEAK_WINDOW = 30
/** En dessous de 10 réponses, le taux d'un tag n'est pas jugé. */
export const WEAK_MIN_ANSWERS = 10
const WEAK_BELOW = 0.7

/**
 * Tags dont les 30 dernières réponses ont moins de 70 % de Good ou Easy.
 * `answers` : la plus récente en premier.
 */
export function weakTags(answers: TaggedAnswer[]): Set<string> {
  const byTag = new Map<string, RatingValue[]>()
  for (const answer of answers) {
    for (const tag of answer.tags) {
      const ratings = byTag.get(tag) ?? []
      if (ratings.length < WEAK_WINDOW) ratings.push(answer.rating)
      byTag.set(tag, ratings)
    }
  }
  const weak = new Set<string>()
  for (const [tag, ratings] of byTag) {
    const success = ratings.filter((rating) => rating >= 3).length / ratings.length
    if (ratings.length >= WEAK_MIN_ANSWERS && success < WEAK_BELOW) weak.add(tag)
  }
  return weak
}
