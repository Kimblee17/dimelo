import type { PlannedChallenge } from '../challenges/rotation'
import type { Person } from '../content/types'
import type { ExerciseType } from '../shared/types'

export const DEFAULT_TARGET_MIN = 12
/** Temps réservé au bilan de fin de session (spec § 3). */
export const SUMMARY_MS = 30_000
/** Nombre minimal d'étapes entre deux occurrences d'un nouvel item. */
export const NEW_ITEM_GAP = 3
/** Une découverte coûte l'équivalent de 3 exercices « mot » (fiche + 2 rappels). */
const DISCOVERY_COST = 3
const REVIEW_SHARE = 0.7
const WEAK_SHARE = 0.15
const WARMUP_SHARE = 0.15
const DAY_MS = 86_400_000

/** Temps réservé au défi de fin de session (spec § 5.3, étape 1). */
export const CHALLENGE_MS = 150_000

/**
 * Budget d'exercices pour une durée cible : la durée moins le bilan, et moins le défi s'il y en a
 * un ; sans défi accessible, son temps est rendu au cœur (spec § 5.3, étapes 1 et 8).
 */
export function budgetFor(targetMin: number, withChallenge = false): number {
  return targetMin * 60_000 - SUMMARY_MS - (withChallenge ? CHALLENGE_MS : 0)
}

/** Étape du cœur de la session : découverte ou exercice. */
export type CoreStep =
  | { kind: 'discover'; itemId: string }
  /** `direct` : rappel direct d'un item d'une étape validée par le test, sans découverte (spec § 5.4). */
  | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean; person?: Person; direct?: boolean }

/** Étape de session : celles du cœur, puis le défi, toujours en dernier (spec § 5.3, étape 6). */
export type SessionStep = CoreStep | { kind: 'challenge'; challenge: PlannedChallenge }

export type ExerciseStep = Extract<SessionStep, { kind: 'exercise' }>

export interface ReviewCandidate {
  itemId: string
  dueAt: Date
  retrievability: number
  exercise: ExerciseType
}

export interface ComposeInput {
  now: Date
  budgetMs: number
  /** Tous les items déjà introduits. */
  reviews: ReviewCandidate[]
  /** Items jamais introduits, dans l'ordre d'introduction souhaité. */
  newItemIds: string[]
  newPerSession: number
  /** Exercice des rappels d'une nouveauté : « mot » par défaut, conjugaison pour un verbe. */
  recallExerciseOf?: (itemId: string) => ExerciseType
  /**
   * Nouveautés introduites en rappel direct (étapes validées par le test de positionnement) :
   * un seul exercice, sans découverte ni rappels (spec § 5.4).
   */
  directItemIds?: ReadonlySet<string>
  /** Items des points faibles, même non dus, les moins stables d'abord (spec § 5.3, étape 4). */
  weakExtras?: ReviewCandidate[]
  durationOf: (exercise: ExerciseType) => number
}

export interface ComposedSession {
  steps: CoreStep[]
  plannedMs: number
  newCount: number
  deferredReviews: number
}

interface PendingRecall {
  itemId: string
  exercise: ExerciseType
  readyAt: number
  left: number
}

const byRetrievability = (a: ReviewCandidate, b: ReviewCandidate) => a.retrievability - b.retrievability
const byDueDate = (a: ReviewCandidate, b: ReviewCandidate) => a.dueAt.getTime() - b.dueAt.getTime()

export function composeSession(input: ComposeInput): ComposedSession {
  const { now, budgetMs, durationOf } = input
  const recallOf = input.recallExerciseOf ?? (() => 'word')
  const direct = input.directItemIds ?? new Set<string>()
  const nowMs = now.getTime()
  const selected: ReviewCandidate[] = []
  const chosen = new Set<string>()
  let used = 0
  const tryAdd = (review: ReviewCandidate, limit: number): boolean => {
    const cost = durationOf(review.exercise)
    if (used + cost > limit) return false
    selected.push(review)
    chosen.add(review.itemId)
    used += cost
    return true
  }

  // 1. Révisions dues, les plus fragiles d'abord, jusqu'à 70 % du budget.
  const due = input.reviews.filter((r) => r.dueAt.getTime() <= nowMs).sort(byRetrievability)
  let dueIndex = 0
  while (dueIndex < due.length && tryAdd(due[dueIndex], REVIEW_SHARE * budgetMs)) dueIndex++

  // 2. Nouveautés, seulement si aucune révision due n'a été reportée.
  const newIds: string[] = []
  if (dueIndex === due.length) {
    for (const id of input.newItemIds) {
      const cost = (direct.has(id) ? 1 : DISCOVERY_COST) * durationOf(recallOf(id))
      if (newIds.length >= input.newPerSession || used + cost > budgetMs) break
      newIds.push(id)
      used += cost
    }

    // 3. Points faibles, jusqu'à 15 % du budget, eux aussi seulement sans révision reportée.
    const weakLimit = Math.min(budgetMs, used + WEAK_SHARE * budgetMs)
    for (const extra of input.weakExtras ?? []) {
      if (!chosen.has(extra.itemId) && !tryAdd(extra, weakLimit)) break
    }
  }

  // 4. Remplissage : d'abord les révisions reportées, puis celles dues dans les 24 h.
  while (dueIndex < due.length && tryAdd(due[dueIndex], budgetMs)) dueIndex++
  const deferredReviews = due.length - dueIndex
  if (deferredReviews === 0) {
    const soon = input.reviews
      .filter((r) => r.dueAt.getTime() > nowMs && r.dueAt.getTime() <= nowMs + DAY_MS && !chosen.has(r.itemId))
      .sort(byDueDate)
    for (const review of soon) if (!tryAdd(review, budgetMs)) break
  }

  const steps = orderSteps(selected, newIds, WARMUP_SHARE * budgetMs, durationOf, recallOf, direct)
  return { steps, plannedMs: used, newCount: newIds.length, deferredReviews }
}

function reviewStep(review: ReviewCandidate): CoreStep {
  return { kind: 'exercise', itemId: review.itemId, exercise: review.exercise, isNew: false }
}

/** Prend la prochaine révision en évitant de répéter le type d'exercice précédent. */
function takeNextReview(queue: ReviewCandidate[], steps: CoreStep[]): ReviewCandidate {
  const last = steps.at(-1)
  const lastExercise = last?.kind === 'exercise' ? last.exercise : undefined
  const index = queue.findIndex((r) => r.exercise !== lastExercise)
  return queue.splice(index === -1 ? 0 : index, 1)[0]
}

function earliest(pending: PendingRecall[]): PendingRecall | undefined {
  return pending.reduce<PendingRecall | undefined>((best, p) => (!best || p.readyAt < best.readyAt ? p : best), undefined)
}

function orderSteps(
  reviews: ReviewCandidate[],
  newIds: string[],
  warmupMs: number,
  durationOf: (exercise: ExerciseType) => number,
  recallOf: (itemId: string) => ExerciseType,
  direct: ReadonlySet<string>,
): CoreStep[] {
  const steps: CoreStep[] = []
  const queue = [...reviews]

  // Échauffement : les révisions les plus fragiles.
  let warm = 0
  while (queue.length > 0 && warm < warmupMs) {
    const review = queue.shift()!
    steps.push(reviewStep(review))
    warm += durationOf(review.exercise)
  }

  // Cœur : révisions et nouveautés mêlées, rappels espacés d'au moins NEW_ITEM_GAP étapes.
  const fresh = [...newIds]
  const pending: PendingRecall[] = []
  const placeRecall = (recall: PendingRecall) => {
    const position = steps.length
    steps.push({ kind: 'exercise', itemId: recall.itemId, exercise: recall.exercise, isNew: true })
    recall.left -= 1
    if (recall.left === 0) pending.splice(pending.indexOf(recall), 1)
    else recall.readyAt = position + NEW_ITEM_GAP + 1
  }

  while (queue.length > 0 || fresh.length > 0 || pending.length > 0) {
    const position = steps.length
    const ready = earliest(pending.filter((p) => p.readyAt <= position))
    const onlyNewLeft = queue.length === 0 && fresh.length > 0

    if (ready && !onlyNewLeft) {
      placeRecall(ready)
    } else if (fresh.length > 0 && (queue.length === 0 || position % 2 === 0)) {
      const itemId = fresh.shift()!
      if (direct.has(itemId)) {
        steps.push({ kind: 'exercise', itemId, exercise: recallOf(itemId), isNew: true, direct: true })
      } else {
        steps.push({ kind: 'discover', itemId })
        pending.push({ itemId, exercise: recallOf(itemId), readyAt: position + NEW_ITEM_GAP + 1, left: 2 })
      }
    } else if (queue.length > 0) {
      steps.push(reviewStep(takeNextReview(queue, steps)))
    } else {
      // Aucun rappel n'est prêt et il ne reste rien à intercaler : on place quand même
      // le rappel le plus proche. L'espacement est alors réduit, le rappel n'est pas abandonné.
      placeRecall(earliest(pending)!)
    }
  }
  return steps
}

/** Réinsère un exercice raté quelques étapes plus loin (spec § 4, « Je ne sais pas »). */
export const REINSERT_GAP = 4

/**
 * Rappel direct raté (spec § 5.4) : la fiche de découverte s'affiche juste après, puis l'item suit
 * le parcours normal, deux rappels espacés d'au moins `NEW_ITEM_GAP` étapes, toujours avant le défi.
 */
export function expandFailedDirect<S extends SessionStep>(steps: S[], currentIndex: number, step: ExerciseStep): (S | CoreStep)[] {
  const { direct: _direct, ...rest } = step
  const recall: CoreStep = { ...rest, isNew: true }
  const out: (S | CoreStep)[] = [...steps]
  const end = () => {
    const challengeAt = out.findIndex((s) => s.kind === 'challenge')
    return challengeAt === -1 ? out.length : challengeAt
  }
  let at = currentIndex + 1
  out.splice(at, 0, { kind: 'discover', itemId: step.itemId })
  for (let i = 0; i < 2; i++) {
    at = Math.min(at + NEW_ITEM_GAP + 1, end())
    out.splice(at, 0, recall)
  }
  return out
}

export function reinsertLater<S extends SessionStep>(steps: S[], currentIndex: number, step: ExerciseStep): (S | ExerciseStep)[] {
  // Le défi reste en dernier (spec § 5.3, étape 6) : la reprise passe avant lui.
  const challengeAt = steps.findIndex((s) => s.kind === 'challenge')
  const end = challengeAt === -1 ? steps.length : challengeAt
  const position = Math.min(currentIndex + REINSERT_GAP, end)
  return [...steps.slice(0, position), step, ...steps.slice(position)]
}
