import type { Content } from '../content/types'
import { applyRating, exerciseForLevel, isMastered, maxLevelFor, type LadderLevel } from '../ladder/ladder'
import {
  composeSession,
  DEFAULT_TARGET_MIN,
  NEW_PER_SESSION,
  type ReviewCandidate,
  type SessionStep,
} from '../session/compose'
import { deduceRating, DEFAULT_MS, referenceMs } from '../srs/rating'
import { deserializeCard, serializeCard, type Srs } from '../srs/scheduler'
import type { Repo } from '../storage/repo'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../shared/types'

export interface AnswerInput {
  sessionId: string
  itemId: string
  exercise: ExerciseType
  outcome: Outcome
  ms: number
  hint: HintLevel
  input: InputMode
}

export interface SessionSummary {
  done: number
  correct: number
  successRate: number
  newCount: number
  durationMs: number
}

export interface HomeStats {
  due: number
  newAvailable: number
  introduced: number
  mastered: number
}

export interface Engine {
  readonly content: Content
  homeStats(now: Date): Promise<HomeStats>
  startSession(now: Date): Promise<{ sessionId: string; steps: SessionStep[] }>
  discover(itemId: string, now: Date): Promise<void>
  answer(input: AnswerInput, now: Date): Promise<RatingValue>
  finishSession(sessionId: string, now: Date): Promise<SessionSummary>
}

export interface EngineDeps {
  content: Content
  repo: Repo
  srs: Srs
  targetMin?: 10 | 12 | 15
  newId?: () => string
}

const TIMED_EXERCISES: ExerciseType[] = ['word', 'cloze', 'conjugation', 'sentence', 'situation']

export function createEngine({
  content,
  repo,
  srs,
  targetMin = DEFAULT_TARGET_MIN,
  newId = () => crypto.randomUUID(),
}: EngineDeps): Engine {
  const introducible = (introduced: Set<string>) =>
    content.items.filter((item) => item.kind !== 'verb' && !introduced.has(item.id))

  async function referenceDurations(): Promise<Map<ExerciseType, number>> {
    const entries = await Promise.all(
      TIMED_EXERCISES.map(async (exercise) => [exercise, referenceMs(exercise, await repo.recentCorrectMs(exercise))] as const),
    )
    return new Map(entries)
  }

  return {
    content,

    async homeStats(now) {
      const states = await repo.allStates()
      const introduced = new Set(states.map((s) => s.itemId))
      const mastered = states.filter((s) => {
        const item = content.itemsById.get(s.itemId)
        return item !== undefined && isMastered(s, maxLevelFor(item), s.card.stability)
      })
      return {
        due: states.filter((s) => new Date(s.card.dueAt).getTime() <= now.getTime()).length,
        newAvailable: introducible(introduced).length,
        introduced: introduced.size,
        mastered: mastered.length,
      }
    },

    async startSession(now) {
      const states = await repo.allStates()
      const reviews: ReviewCandidate[] = states.flatMap((s) => {
        const item = content.itemsById.get(s.itemId)
        if (!item) return []
        const card = deserializeCard(s.card)
        const level = Math.min(s.ladder, maxLevelFor(item)) as LadderLevel
        return [{ itemId: s.itemId, dueAt: card.dueAt, retrievability: srs.retrievability(card, now), exercise: exerciseForLevel(level) }]
      })
      const durations = await referenceDurations()
      const { steps, newCount } = composeSession({
        now,
        budgetMs: targetMin * 60_000,
        reviews,
        newItemIds: introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id),
        newPerSession: NEW_PER_SESSION,
        durationOf: (exercise) => durations.get(exercise) ?? DEFAULT_MS[exercise],
      })
      const sessionId = newId()
      await repo.putSession({
        id: sessionId,
        startedAt: now.toISOString(),
        targetMin,
        mode: 'normal',
        planned: steps.filter((s) => s.kind === 'exercise').length,
        done: 0,
        success: 0,
        reviewSuccess: 0,
        newCount,
      })
      return { sessionId, steps }
    },

    async discover(itemId, now) {
      if (await repo.getState(itemId)) return
      await repo.putState({
        itemId,
        card: serializeCard(srs.newCard(now)),
        ladder: 1,
        streakAtLevel: 0,
        introducedAt: now.toISOString(),
      })
    },

    async answer(input, now) {
      const item = content.itemsById.get(input.itemId)
      if (!item) throw new Error(`Item inconnu : ${input.itemId}`)
      const state = (await repo.getState(input.itemId)) ?? {
        itemId: input.itemId,
        card: serializeCard(srs.newCard(now)),
        ladder: 1 as LadderLevel,
        streakAtLevel: 0,
        introducedAt: now.toISOString(),
      }
      const rating = deduceRating({
        outcome: input.outcome,
        ms: input.ms,
        hint: input.hint,
        referenceMs: referenceMs(input.exercise, await repo.recentCorrectMs(input.exercise)),
      })
      const card = srs.review(deserializeCard(state.card), rating, now)
      const ladder = applyRating(state, rating, maxLevelFor(item))
      await repo.putState({ ...state, ...ladder, card: serializeCard(card) })
      await repo.addReview({
        itemId: input.itemId,
        sessionId: input.sessionId,
        exercise: input.exercise,
        outcome: input.outcome,
        rating,
        ms: input.ms,
        hint: input.hint,
        input: input.input,
        at: now.toISOString(),
      })
      const session = await repo.getSession(input.sessionId)
      if (session) await repo.putSession({ ...session, done: session.done + 1 })
      return rating
    },

    async finishSession(sessionId, now) {
      const session = await repo.getSession(sessionId)
      const startedAt = session?.startedAt ?? now.toISOString()
      const reviews = await repo.reviewsOfSession(sessionId)
      const itemIds = [...new Set(reviews.map((r) => r.itemId))]
      const states = await Promise.all(itemIds.map((id) => repo.getState(id)))
      const newIds = new Set(states.filter((s) => s !== undefined && s.introducedAt >= startedAt).map((s) => s!.itemId))
      const correct = reviews.filter((r) => r.rating >= 3).length
      const old = reviews.filter((r) => !newIds.has(r.itemId))
      const successRate = reviews.length > 0 ? correct / reviews.length : 0
      // Sans révision dans la session, on ne pénalise pas : taux de 1.
      const reviewSuccess = old.length > 0 ? old.filter((r) => r.rating >= 3).length / old.length : 1
      if (session) {
        await repo.putSession({
          ...session,
          endedAt: now.toISOString(),
          done: reviews.length,
          success: successRate,
          reviewSuccess,
          newCount: newIds.size,
        })
      }
      return {
        done: reviews.length,
        correct,
        successRate,
        newCount: newIds.size,
        durationMs: now.getTime() - new Date(startedAt).getTime(),
      }
    },
  }
}
