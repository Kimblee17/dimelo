import type { ExerciseType } from '../shared/types'
import type {
  ChallengeRecordRow,
  DimeloDb,
  HiddenItemRow,
  ItemStateRow,
  PlacementLogRow,
  ReviewLogRow,
  SessionLogRow,
  SettingsRow,
  StageProgressRow,
  UserItemRow,
} from './db'

/** Tout le contenu de la base, tel qu'il est sauvegardé (spec § 9). */
export interface StoredData {
  itemStates: ItemStateRow[]
  reviewLogs: ReviewLogRow[]
  sessionLogs: SessionLogRow[]
  settings: SettingsRow | null
  stageProgress: StageProgressRow[]
  challengeRecords: ChallengeRecordRow[]
  placementLogs: PlacementLogRow[]
  userItems: UserItemRow[]
  hiddenItems: HiddenItemRow[]
}

export interface Repo {
  allStates(): Promise<ItemStateRow[]>
  getState(itemId: string): Promise<ItemStateRow | undefined>
  putState(row: ItemStateRow): Promise<void>
  addReview(row: Omit<ReviewLogRow, 'id'>): Promise<void>
  /** Temps (ms) des dernières réponses justes à ce type d'exercice, les plus récentes en premier. */
  recentCorrectMs(exercise: ExerciseType, limit?: number): Promise<number[]>
  /** Dernières réponses, toutes sessions confondues, les plus récentes en premier. */
  recentReviews(limit: number): Promise<ReviewLogRow[]>
  reviewsOfSession(sessionId: string): Promise<ReviewLogRow[]>
  putSession(row: SessionLogRow): Promise<void>
  getSession(id: string): Promise<SessionLogRow | undefined>
  /** Toutes les sessions, la plus récente en premier. */
  allSessions(): Promise<SessionLogRow[]>
  getSettings(): Promise<SettingsRow | undefined>
  putSettings(row: SettingsRow): Promise<void>
  allStageProgress(): Promise<StageProgressRow[]>
  putStageProgress(row: StageProgressRow): Promise<void>
  allChallengeRecords(): Promise<ChallengeRecordRow[]>
  getChallengeRecord(key: string): Promise<ChallengeRecordRow | undefined>
  putChallengeRecord(row: ChallengeRecordRow): Promise<void>
  allPlacementLogs(): Promise<PlacementLogRow[]>
  addPlacementLog(row: Omit<PlacementLogRow, 'id'>): Promise<void>
  allUserItems(): Promise<UserItemRow[]>
  putUserItem(row: UserItemRow): Promise<void>
  /** Supprime un mot de l'utilisateur et sa progression (état de l'item). */
  deleteUserItem(id: string): Promise<void>
  allHiddenItems(): Promise<HiddenItemRow[]>
  putHiddenItem(row: HiddenItemRow): Promise<void>
  deleteHiddenItem(itemId: string): Promise<void>
  /** Clé API Anthropic, gardée hors de la sauvegarde. */
  getApiKey(): Promise<string | undefined>
  putApiKey(apiKey: string): Promise<void>
  deleteApiKey(): Promise<void>
  exportAll(): Promise<StoredData>
  /** Remplace tout le contenu de la base, en une seule transaction. */
  replaceAll(data: StoredData): Promise<void>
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
    recentReviews: (limit) => db.reviewLogs.orderBy('at').reverse().limit(limit).toArray(),
    reviewsOfSession: (sessionId) => db.reviewLogs.where('sessionId').equals(sessionId).toArray(),
    putSession: async (row) => {
      await db.sessionLogs.put(row)
    },
    getSession: (id) => db.sessionLogs.get(id),
    allSessions: () => db.sessionLogs.orderBy('startedAt').reverse().toArray(),
    getSettings: () => db.settings.get('settings'),
    putSettings: async (row) => {
      await db.settings.put(row)
    },
    allStageProgress: () => db.stageProgress.toArray(),
    putStageProgress: async (row) => {
      await db.stageProgress.put(row)
    },
    allChallengeRecords: () => db.challengeRecords.toArray(),
    getChallengeRecord: (key) => db.challengeRecords.get(key),
    putChallengeRecord: async (row) => {
      await db.challengeRecords.put(row)
    },
    allPlacementLogs: () => db.placementLogs.toArray(),
    addPlacementLog: async (row) => {
      await db.placementLogs.add(row)
    },
    allUserItems: () => db.userItems.toArray(),
    putUserItem: async (row) => {
      await db.userItems.put(row)
    },
    deleteUserItem: (id) =>
      db.transaction('rw', [db.userItems, db.itemStates], async () => {
        await db.userItems.delete(id)
        await db.itemStates.delete(id)
      }),
    allHiddenItems: () => db.hiddenItems.toArray(),
    putHiddenItem: async (row) => {
      await db.hiddenItems.put(row)
    },
    deleteHiddenItem: async (itemId) => {
      await db.hiddenItems.delete(itemId)
    },
    getApiKey: async () => (await db.secrets.get('anthropic'))?.apiKey,
    putApiKey: async (apiKey) => {
      await db.secrets.put({ id: 'anthropic', apiKey })
    },
    deleteApiKey: async () => {
      await db.secrets.delete('anthropic')
    },
    exportAll: async () => ({
      itemStates: await db.itemStates.toArray(),
      reviewLogs: await db.reviewLogs.toArray(),
      sessionLogs: await db.sessionLogs.toArray(),
      settings: (await db.settings.get('settings')) ?? null,
      stageProgress: await db.stageProgress.toArray(),
      challengeRecords: await db.challengeRecords.toArray(),
      placementLogs: await db.placementLogs.toArray(),
      userItems: await db.userItems.toArray(),
      hiddenItems: await db.hiddenItems.toArray(),
    }),
    replaceAll: (data) =>
      db.transaction('rw', [db.itemStates, db.reviewLogs, db.sessionLogs, db.settings, db.stageProgress, db.challengeRecords, db.placementLogs, db.userItems, db.hiddenItems], async () => {
        await Promise.all([
          db.itemStates.clear(),
          db.reviewLogs.clear(),
          db.sessionLogs.clear(),
          db.settings.clear(),
          db.stageProgress.clear(),
          db.challengeRecords.clear(),
          db.placementLogs.clear(),
          db.userItems.clear(),
          db.hiddenItems.clear(),
        ])
        await db.itemStates.bulkPut(data.itemStates)
        await db.reviewLogs.bulkPut(data.reviewLogs)
        await db.sessionLogs.bulkPut(data.sessionLogs)
        if (data.settings) await db.settings.put(data.settings)
        await db.stageProgress.bulkPut(data.stageProgress)
        await db.challengeRecords.bulkPut(data.challengeRecords)
        await db.placementLogs.bulkPut(data.placementLogs)
        await db.userItems.bulkPut(data.userItems)
        await db.hiddenItems.bulkPut(data.hiddenItems)
      }),
  }
}
