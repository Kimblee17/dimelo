import { DefaultScheduler, type DefaultSchedulerCard, type Grade } from 'ts-fsrs'
import type { RatingValue } from '../shared/types'

export type FsrsCard = DefaultSchedulerCard

/** Carte FSRS stockable en JSON / IndexedDB (dates en ISO). */
export type SerializedCard = Omit<FsrsCard, 'dueAt' | 'lastReviewAt'> & {
  dueAt: string
  lastReviewAt: string | null
}

export interface Srs {
  newCard(now: Date): FsrsCard
  review(card: FsrsCard, rating: RatingValue, now: Date): FsrsCard
  /** Probabilité de rappel entre 0 et 1 (0 pour une carte jamais révisée). */
  retrievability(card: FsrsCard, now: Date): number
}

export async function createSrs(): Promise<Srs> {
  const scheduler = await DefaultScheduler({ desiredRetention: 0.9, enableFuzz: false })
  return {
    newCard: (now) => scheduler.newCard({ now }),
    review: (card, rating, now) => scheduler.review({ card, grade: rating as Grade, now }).card,
    retrievability: (card, now) => {
      if (!card.lastReviewAt) return 0
      const elapsedDays = scheduler.chrono.difference(card.lastReviewAt, now)
      return scheduler.model.forgettingCurve(card, elapsedDays)
    },
  }
}

export function serializeCard(card: FsrsCard): SerializedCard {
  return {
    ...card,
    dueAt: card.dueAt.toISOString(),
    lastReviewAt: card.lastReviewAt ? card.lastReviewAt.toISOString() : null,
  }
}

export function deserializeCard(card: SerializedCard): FsrsCard {
  return {
    ...card,
    dueAt: new Date(card.dueAt),
    lastReviewAt: card.lastReviewAt ? new Date(card.lastReviewAt) : null,
  } as FsrsCard
}
