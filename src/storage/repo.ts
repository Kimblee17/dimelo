import type { ExerciseType } from '../shared/types'
import type { DimeloDb, ItemStateRow, ReviewLogRow, SessionLogRow } from './db'

export interface Repo {
  allStates(): Promise<ItemStateRow[]>
  getState(itemId: string): Promise<ItemStateRow | undefined>
  putState(row: ItemStateRow): Promise<void>
  addReview(row: Omit<ReviewLogRow, 'id'>): Promise<void>
  /** Temps (ms) des dernières réponses justes à ce type d'exercice, les plus récentes en premier. */
  recentCorrectMs(exercise: ExerciseType, limit?: number): Promise<number[]>
  reviewsOfSession(sessionId: string): Promise<ReviewLogRow[]>
  putSession(row: SessionLogRow): Promise<void>
  getSession(id: string): Promise<SessionLogRow | undefined>
}

export function createRepo(db: DimeloDb): Repo {
  return {
    allStates: () => db.itemStates.toArray(),
    getState: (itemId) => db.itemStates.get(itemId),
    putState: async (row) => {
      await db.itemStates.put(row)
    },
    addReview: async (row) => {
      await db.reviewLogs.add(row)
    },
    recentCorrectMs: async (exercise, limit = 20) => {
      const rows = await db.reviewLogs.where('exercise').equals(exercise).toArray()
      return rows
        .filter((r) => r.outcome !== 'wrong' && r.outcome !== 'skipped')
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, limit)
        .map((r) => r.ms)
    },
    reviewsOfSession: (sessionId) => db.reviewLogs.where('sessionId').equals(sessionId).toArray(),
    putSession: async (row) => {
      await db.sessionLogs.put(row)
    },
    getSession: (id) => db.sessionLogs.get(id),
  }
}
