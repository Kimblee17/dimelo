import type { Person, StageId } from '../content/types'
import type { HintLevel, Outcome } from '../shared/types'

/** Items tirés par étape, en traduction de mot (spec § 5.4). */
export const WORDS_PER_STAGE = 5
/** Un item est « déjà connu » s'il est juste en moins de 1,5 × la durée par défaut de son exercice. */
export const KNOWN_SLACK = 1.5
/** Part des questions d'une étape à réussir pour la valider (5 sur 6). */
export const VALIDATE_SHARE = 5 / 6
/** Part sous laquelle (ou à laquelle) une étape compte comme ratée pour l'arrêt anticipé (2 sur 6). */
export const STOP_SHARE = 2 / 6
/** Nombre d'étapes ratées d'affilée qui arrêtent le test. */
export const STOP_AFTER = 2

export type PlacementExercise = 'word' | 'conjugation'

export interface PlacementQuestion {
  itemId: string
  exercise: PlacementExercise
  /** Conjugaison : personne demandée. */
  person?: Person
}

export interface PlacementStage {
  stageId: StageId
  questions: PlacementQuestion[]
}

/** Ce que le test sait d'une étape avant de commencer. */
export interface PlacementCandidates {
  stageId: StageId
  /** Mots et expressions de l'étape pas encore introduits. */
  words: string[]
  /** Conjugaisons de l'étape, au temps de son point de grammaire, pas encore introduites. */
  verbs: string[]
}

export interface PlacementAnswer {
  itemId: string
  exercise: PlacementExercise
  outcome: Outcome
  hint: HintLevel
  ms: number
}

export interface PlacementResult {
  /** Étapes dont au moins une question a été posée, dans l'ordre du voyage. */
  stagesTested: StageId[]
  /** Items justes et rapides : ils entrent au palier 2 (spec § 5.4). */
  knownItemIds: string[]
  /** Étapes validées par le test : débloquées, scène non exigée. */
  validatedStages: StageId[]
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Questions du test, étape par étape dans l'ordre du voyage : 5 mots tirés au hasard et
 * 1 conjugaison du point de grammaire (moins s'il en reste moins à tester). Une étape sans rien
 * à tester n'apparaît pas.
 */
export function buildPlacement(stages: PlacementCandidates[], random: () => number): PlacementStage[] {
  return stages.flatMap(({ stageId, words, verbs }) => {
    const questions: PlacementQuestion[] = shuffled(words, random)
      .slice(0, WORDS_PER_STAGE)
      .map((itemId) => ({ itemId, exercise: 'word' }))
    const [verb] = shuffled(verbs, random)
    if (verb !== undefined) questions.push({ itemId: verb, exercise: 'conjugation', person: Math.floor(random() * 6) as Person })
    return questions.length > 0 ? [{ stageId, questions }] : []
  })
}

/** Juste, sans indice et rapide : l'item est déjà connu (« à peu près » ne compte pas). */
export function isKnown(answer: PlacementAnswer, defaultMs: (exercise: PlacementExercise) => number): boolean {
  const correct = answer.outcome !== 'wrong' && answer.outcome !== 'skipped' && answer.outcome !== 'self-hard'
  return correct && answer.hint === 0 && answer.ms < KNOWN_SLACK * defaultMs(answer.exercise)
}

/** Part des questions d'une étape réussies (déjà connues). */
const shareOf = (stage: PlacementStage, known: ReadonlySet<string>) =>
  stage.questions.filter((q) => known.has(q.itemId)).length / stage.questions.length

/**
 * Faut-il arrêter après les étapes déjà jouées ? Oui après 2 étapes consécutives à 2/6 ou moins
 * (spec § 5.4, arrêt anticipé).
 */
export function shouldStop(played: PlacementStage[], known: ReadonlySet<string>): boolean {
  const last = played.slice(-STOP_AFTER)
  return last.length === STOP_AFTER && last.every((stage) => shareOf(stage, known) <= STOP_SHARE)
}

/**
 * Résultat du test. Une étape est validée si elle est à 5/6 ou plus et que toutes les étapes
 * précédentes le sont aussi, ou étaient déjà réussies (`done`). Une étape sans question (déjà
 * entièrement introduite) ne compte que si elle était réussie.
 *
 * @param played étapes jouées, dans l'ordre (le test a pu s'arrêter avant la fin)
 * @param order toutes les étapes avec du contenu, dans l'ordre du voyage
 */
export function placementResult(
  played: PlacementStage[],
  answers: PlacementAnswer[],
  order: StageId[],
  done: ReadonlySet<StageId>,
  defaultMs: (exercise: PlacementExercise) => number,
): PlacementResult {
  const known = new Set(answers.filter((answer) => isKnown(answer, defaultMs)).map((answer) => answer.itemId))
  const byStage = new Map(played.map((stage) => [stage.stageId, stage]))
  const validatedStages: StageId[] = []
  for (const stageId of order) {
    if (done.has(stageId)) continue
    const stage = byStage.get(stageId)
    if (!stage || shareOf(stage, known) < VALIDATE_SHARE) break
    validatedStages.push(stageId)
  }
  return {
    stagesTested: played.map((stage) => stage.stageId),
    knownItemIds: [...known],
    validatedStages,
  }
}
