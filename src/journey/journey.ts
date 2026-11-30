import type { Stage, StageId } from '../content/types'
import type { HintLevel, Outcome, RatingValue } from '../shared/types'

/** Part des items d'une étape au palier 2 ou plus qui rend sa scène disponible (spec § 6). */
export const SCENE_THRESHOLD = 0.7
/** Une scène est réussie si au plus une réplique est ratée (spec § 6). */
export const SCENE_MAX_FAILURES = 1
/** Palier à partir duquel un item compte pour débloquer la scène. */
const READY_LEVEL = 2

/** Ce que le voyage sait d'une étape réussie (spec § 9, `StageProgress`). */
export interface StageRecord {
  stageId: StageId
  sceneDoneAt?: string
  validatedByPlacement?: boolean
}

export interface StageInput {
  stage: Stage
  /** Items de l'étape (hors conjugaisons, qui suivent leur propre logique). */
  itemIds: string[]
  hasScene: boolean
}

/**
 * - `soon` : pas encore de contenu ;
 * - `locked` : l'étape précédente n'est pas réussie ;
 * - `open` : en cours ;
 * - `done` : scène réussie (ou étape validée par le test de positionnement).
 */
export type StageState = 'soon' | 'locked' | 'open' | 'done'

export interface StageView {
  stage: Stage
  state: StageState
  itemCount: number
  /** Items au palier 2 ou plus. */
  readyCount: number
  /** `readyCount / itemCount`, 0 sans item. */
  ratio: number
  sceneAvailable: boolean
  sceneDoneAt?: string
}

export interface Journey {
  stages: StageView[]
  /** Étape en cours : la première ouverte, sinon la dernière réussie, sinon la première. */
  current: StageView
  /** Étapes débloquées (en cours ou réussies), dans l'ordre du voyage. */
  unlocked: StageId[]
}

/**
 * État du voyage (spec § 6) : l'étape 1 est ouverte d'office ; une étape réussie ouvre la
 * suivante ; sa scène est disponible quand 70 % de ses items sont au palier 2 ou plus.
 * Une étape sans contenu (`soon`) interrompt la chaîne.
 */
export function journeyOf(inputs: StageInput[], ladderOf: (itemId: string) => number | undefined, records: StageRecord[]): Journey {
  const byStage = new Map(records.map((record) => [record.stageId, record]))
  const ordered = [...inputs].sort((a, b) => a.stage.order - b.stage.order)
  let reachable = true
  const stages = ordered.map(({ stage, itemIds, hasScene }): StageView => {
    const record = byStage.get(stage.id)
    const readyCount = itemIds.filter((id) => (ladderOf(id) ?? 0) >= READY_LEVEL).length
    const ratio = itemIds.length > 0 ? readyCount / itemIds.length : 0
    const base = { stage, itemCount: itemIds.length, readyCount, ratio, sceneDoneAt: record?.sceneDoneAt }
    if (itemIds.length === 0) {
      reachable = false
      return { ...base, state: 'soon', sceneAvailable: false }
    }
    if (!reachable) return { ...base, state: 'locked', sceneAvailable: false }
    const done = record?.sceneDoneAt !== undefined || record?.validatedByPlacement === true
    reachable = done
    return {
      ...base,
      state: done ? 'done' : 'open',
      sceneAvailable: !done && hasScene && ratio >= SCENE_THRESHOLD,
    }
  })
  const open = stages.filter((view) => view.state === 'open' || view.state === 'done')
  const current = stages.find((view) => view.state === 'open') ?? open.at(-1) ?? stages[0]
  return { stages, current, unlocked: open.map((view) => view.stage.id) }
}

/** Note d'une réplique de scène : les scènes ne touchent ni FSRS ni les paliers. */
export function sceneLineRating(outcome: Outcome, hint: HintLevel): RatingValue {
  if (outcome === 'wrong' || outcome === 'skipped') return 1
  if (outcome === 'typo' || outcome === 'article' || outcome === 'self-hard' || hint > 0) return 2
  return 3
}

/** Scène réussie : au plus une réplique ratée. */
export function scenePassed(ratings: RatingValue[]): boolean {
  return ratings.filter((rating) => rating === 1).length <= SCENE_MAX_FAILURES
}
