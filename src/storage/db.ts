import Dexie, { type DexieOptions, type EntityTable } from 'dexie'
import type { ChallengeKind } from '../challenges/rotation'
import type { ChallengeRecord } from '../challenges/records'
import type { LadderLevel } from '../ladder/ladder'
import type { SessionMode } from '../session/policy'
import type { SessionStep } from '../session/compose'
import type { SerializedCard } from '../srs/scheduler'
import type { UserItem } from '../content/carnet'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../shared/types'

export interface ItemStateRow {
  itemId: string
  card: SerializedCard
  ladder: LadderLevel
  streakAtLevel: number
  introducedAt: string
  /** Items de conjugaison : erreurs par personne, pour interroger plus souvent les plus ratées. */
  personErrors?: number[]
}

export interface ReviewLogRow {
  id?: number
  itemId: string
  sessionId: string
  exercise: ExerciseType
  outcome: Outcome
  rating: RatingValue
  ms: number
  hint: HintLevel
  input: InputMode
  at: string
}

export interface SessionLogRow {
  id: string
  startedAt: string
  endedAt?: string
  targetMin: 10 | 12 | 15
  mode: SessionMode
  /** Session de la rampe de démarrage (spec § 5.5) ; absent pour les sessions de M1. */
  ramp?: boolean
  planned: number
  done: number
  success: number
  reviewSuccess: number
  /** Nombre de réponses de révision ; absent pour les sessions de M1. */
  reviewCount?: number
  newCount: number
  /** Étapes prévues et position atteinte, pour reprendre la session le même jour (spec § 3). */
  steps?: SessionStep[]
  index?: number
  /** Durée prévue des étapes avant le défi, pour retirer des exercices si la session prend du retard (spec § 5.3, étape 7). */
  plannedMs?: number
  /** Défi joué : sert à la rotation (spec § 7) et au bilan. */
  challenge?: { kind: ChallengeKind; key: string; score: number }
  /** Étape en cours et mots bien installés au début de la session, pour le bilan (redesign § 5.3) ; absent avant M10. */
  stageAtStart?: { stageId: string; ready: number }
}

export type TargetMin = 10 | 12 | 15

/** Vitesse de la synthèse vocale : lente, normale, rapide. */
export type TtsRate = 0.7 | 0.9 | 1.1

export interface SettingsRow {
  id: 'settings'
  targetMin: TargetMin
  /** Répondre à voix haute ; absent avant M3 (activé par défaut). */
  voice?: boolean
  /** Lire les réponses à voix haute ; absent avant M3 (activé par défaut). */
  audio?: boolean
  ttsRate?: TtsRate
  lastBackupAt?: string
  /** Modèle du mode IA ; absent avant M7 (Opus par défaut). */
  aiModel?: AiModel
  /** Dépense estimée du mode IA, en dollars, depuis `since` (date ISO). */
  aiSpend?: { usd: number; since: string }
}

/** Modèle du mode IA : Opus 5.5 (meilleur espagnol) ou Haiku 5.5 (beaucoup moins cher). */
export type AiModel = 'opus' | 'haiku'

/** Secret gardé sur l'appareil, jamais sauvegardé (design M7 § 6). */
export interface SecretRow {
  id: 'anthropic'
  apiKey: string
}

/** Progression du voyage : une ligne par étape réussie (spec § 9). */
export interface StageProgressRow {
  stageId: string
  /** Scène de l'étape réussie. */
  sceneDoneAt?: string
  /** Étape validée par le test de positionnement (M5c). */
  validatedByPlacement?: boolean
  /** Mission de conversation (mode IA) réussie pour la première fois. */
  missionDoneAt?: string
}

/** Record d'un défi (spec § 9). */
export type ChallengeRecordRow = ChallengeRecord

/** Un test de positionnement passé ou refusé (spec § 9, `PlacementLog`) ; refusé : listes vides. */
export interface PlacementLogRow {
  id?: number
  at: string
  stagesTested: string[]
  knownItemIds: string[]
  validatedStages: string[]
}

/** Mot ajouté par l'utilisateur dans « Mon carnet » (spec § 9, `UserItem`). */
export type UserItemRow = UserItem

/** Mot importé mis de côté par l'utilisateur : il n'est plus proposé (spec M6 § 3). */
export interface HiddenItemRow {
  itemId: string
  hiddenAt: string
}

export type DimeloDb = Dexie & {
  itemStates: EntityTable<ItemStateRow, 'itemId'>
  reviewLogs: EntityTable<ReviewLogRow, 'id'>
  sessionLogs: EntityTable<SessionLogRow, 'id'>
  settings: EntityTable<SettingsRow, 'id'>
  stageProgress: EntityTable<StageProgressRow, 'stageId'>
  challengeRecords: EntityTable<ChallengeRecordRow, 'key'>
  placementLogs: EntityTable<PlacementLogRow, 'id'>
  userItems: EntityTable<UserItemRow, 'id'>
  hiddenItems: EntityTable<HiddenItemRow, 'itemId'>
  secrets: EntityTable<SecretRow, 'id'>
}

/** `options` permet de fournir une autre implémentation d'IndexedDB (stockage en mémoire). */
export function openDb(name = 'dimelo', options?: DexieOptions): DimeloDb {
  const db = new Dexie(name, options) as DimeloDb
  db.version(1).stores({
    itemStates: 'itemId',
    reviewLogs: '++id, itemId, sessionId, exercise, at',
    sessionLogs: 'id, startedAt',
  })
  db.version(2).stores({ settings: 'id' })
  db.version(3).stores({ stageProgress: 'stageId' })
  db.version(4).stores({ challengeRecords: 'key' })
  db.version(5).stores({ placementLogs: '++id' })
  db.version(6).stores({ userItems: 'id', hiddenItems: 'itemId' })
  db.version(7).stores({ secrets: 'id' })
  return db
}
