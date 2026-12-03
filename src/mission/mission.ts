import type { RatingValue } from '../shared/types'

/** Nombre maximal de répliques de l'utilisateur (design M7 § 3). */
export const MAX_LEARNER_TURNS = 10
/** Nombre maximal de mots transmis à l'IA. */
export const MAX_WORDS = 15

export interface MissionProgress {
  /** Sous-objectifs atteints, dans l'ordre où ils l'ont été. */
  stepsDone: string[]
  learnerTurns: number
  /** Le personnage a conclu la conversation. */
  concluded: boolean
}

export const START_PROGRESS: MissionProgress = { stepsDone: [], learnerTurns: 0, concluded: false }

/**
 * Après une réplique de l'utilisateur et la réponse du personnage : un sous-objectif coché le reste.
 * Si le personnage conclut (`missionComplete`), on lui fait confiance : les sous-objectifs restants
 * sont cochés, pour ne pas terminer sur une mission « pas encore réussie » que l'on ne peut plus finir.
 */
export function afterTurn(
  progress: MissionProgress,
  turn: { stepsDone: string[]; missionComplete: boolean },
  stepIds: readonly string[],
): MissionProgress {
  const known = new Set(stepIds)
  const added = turn.stepsDone.filter((id) => known.has(id) && !progress.stepsDone.includes(id))
  if (turn.missionComplete) added.push(...stepIds.filter((id) => !progress.stepsDone.includes(id) && !added.includes(id)))
  return {
    stepsDone: [...progress.stepsDone, ...new Set(added)],
    learnerTurns: progress.learnerTurns + 1,
    concluded: progress.concluded || turn.missionComplete,
  }
}

/** Mission réussie : tous les sous-objectifs sont atteints. */
export const missionSucceeded = (progress: MissionProgress, stepIds: readonly string[]) =>
  stepIds.every((id) => progress.stepsDone.includes(id))

/** La conversation s'arrête : mission réussie, personnage qui conclut, ou 10 répliques. */
export const conversationOver = (progress: MissionProgress, stepIds: readonly string[]) =>
  progress.concluded || missionSucceeded(progress, stepIds) || progress.learnerTurns >= MAX_LEARNER_TURNS

/**
 * Révisions issues du bilan (spec § 11, usage 3) : Good pour les mots bien employés, Again pour les
 * mots ratés ; un mot dans les deux listes compte comme raté ; les mots non transmis sont ignorés.
 */
export function conversationRatings(offered: readonly string[], used: readonly string[], missed: readonly string[]): Map<string, RatingValue> {
  const known = new Set(offered)
  const ratings = new Map<string, RatingValue>()
  for (const id of used) if (known.has(id)) ratings.set(id, 3)
  for (const id of missed) if (known.has(id)) ratings.set(id, 1)
  return ratings
}

export interface WordCandidate {
  id: string
  /** Rang de l'étape du mot dans le voyage. */
  stageOrder: number
  mastered: boolean
}

/**
 * Mots transmis à l'IA : des mots déjà vus, de l'étape de la mission puis des étapes précédentes
 * (les plus proches d'abord), ceux en cours d'apprentissage avant ceux maîtrisés.
 */
export function pickWords(candidates: readonly WordCandidate[], missionOrder: number, limit = MAX_WORDS): string[] {
  return candidates
    .filter((word) => word.stageOrder <= missionOrder)
    .map((word, index) => ({ word, index }))
    .sort(
      (a, b) =>
        b.word.stageOrder - a.word.stageOrder || Number(a.word.mastered) - Number(b.word.mastered) || a.index - b.index,
    )
    .slice(0, limit)
    .map(({ word }) => word.id)
}
