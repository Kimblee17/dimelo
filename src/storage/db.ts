import Dexie, { type EntityTable } from 'dexie'
import type { LadderLevel } from '../ladder/ladder'
import type { SerializedCard } from '../srs/scheduler'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../shared/types'

export interface ItemStateRow {
  itemId: string
  card: SerializedCard
  ladder: LadderLevel
  streakAtLevel: number
  introducedAt: string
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
  mode: 'ramp' | 'light' | 'normal'
  planned: number
  done: number
  success: number
  reviewSuccess: number
  newCount: number
}

export type DimeloDb = Dexie & {
  itemStates: EntityTable<ItemStateRow, 'itemId'>
  reviewLogs: EntityTable<ReviewLogRow, 'id'>
  sessionLogs: EntityTable<SessionLogRow, 'id'>
}

export function openDb(name = 'dimelo'): DimeloDb {
  const db = new Dexie(name) as DimeloDb
  db.version(1).stores({
    itemStates: 'itemId',
    reviewLogs: '++id, itemId, sessionId, exercise, at',
    sessionLogs: 'id, startedAt',
  })
  return db
}
