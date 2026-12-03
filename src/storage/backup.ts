import type { StoredData } from './repo'

/** Sauvegarde JSON de la progression (spec § 9 et § 12). */
export const BACKUP_VERSION = 1

export interface Backup extends StoredData {
  app: 'dimelo'
  version: number
  exportedAt: string
}

export class BackupError extends Error {}

export function createBackup(data: StoredData, now: Date): Backup {
  return { app: 'dimelo', version: BACKUP_VERSION, exportedAt: now.toISOString(), ...data }
}

/** Nom de fichier proposé au téléchargement, par exemple `dimelo-sauvegarde-2026-12-01.json`. */
export function backupFileName(backup: Backup): string {
  return `dimelo-sauvegarde-${backup.exportedAt.slice(0, 10)}.json`
}

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isRating = (value: unknown) => value === 1 || value === 2 || value === 3 || value === 4
const isTargetMin = (value: unknown) => value === 10 || value === 12 || value === 15
const isTtsRate = (value: unknown) => value === 0.7 || value === 0.9 || value === 1.1
const isOptional = (value: unknown, isValid: (value: unknown) => boolean) => value === undefined || isValid(value)
const isBoolean = (value: unknown) => typeof value === 'boolean'
const isPersonErrors = (value: unknown) => Array.isArray(value) && value.length === 6 && value.every((n) => isNumber(n) && n >= 0)

/** Réglages : les champs vocaux (M3) sont facultatifs, pour lire les sauvegardes de M2. */
const isSettings = (value: unknown) =>
  isObject(value) &&
  value.id === 'settings' &&
  isTargetMin(value.targetMin) &&
  isOptional(value.voice, isBoolean) &&
  isOptional(value.audio, isBoolean) &&
  isOptional(value.ttsRate, isTtsRate) &&
  isOptional(value.aiModel, (model) => model === 'opus' || model === 'haiku') &&
  isOptional(value.aiSpend, (spend) => isObject(spend) && isNumber(spend.usd) && isString(spend.since))

function checkRows(value: unknown, list: string, row: string, isValid: (row: Json) => boolean): void {
  if (!Array.isArray(value)) throw new BackupError(`Sauvegarde endommagée : ${list} absente.`)
  const index = value.findIndex((entry) => !isObject(entry) || !isValid(entry))
  if (index !== -1) throw new BackupError(`Sauvegarde endommagée : ${row} n° ${index + 1} invalide.`)
}

/** Lit et valide une sauvegarde. Lève une `BackupError` au message lisible si elle est inutilisable. */
export function parseBackup(text: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Dímelo.')
  }
  if (!isObject(raw) || raw.app !== 'dimelo' || !isNumber(raw.version)) {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Dímelo.')
  }
  if (raw.version > BACKUP_VERSION) {
    throw new BackupError('Cette sauvegarde vient d’une version plus récente de Dímelo : mets l’application à jour.')
  }
  if (!isString(raw.exportedAt)) throw new BackupError('Sauvegarde endommagée : date d’export manquante.')
  checkRows(raw.itemStates, 'liste des états', 'état', (row) =>
    isString(row.itemId) &&
    isObject(row.card) &&
    isString(row.card.dueAt) &&
    isRating(row.ladder) &&
    isString(row.introducedAt) &&
    isOptional(row.personErrors, isPersonErrors),
  )
  checkRows(raw.reviewLogs, 'liste des réponses', 'réponse', (row) =>
    isString(row.itemId) && isString(row.sessionId) && isString(row.at) && isRating(row.rating) && isNumber(row.ms),
  )
  checkRows(raw.sessionLogs, 'liste des sessions', 'session', (row) => isString(row.id) && isString(row.startedAt) && isTargetMin(row.targetMin))
  if (raw.settings !== null && !isSettings(raw.settings)) {
    throw new BackupError('Sauvegarde endommagée : réglages invalides.')
  }
  // Progression du voyage (M5a) : absente des sauvegardes plus anciennes, elle vaut alors une liste vide.
  const stageProgress = raw.stageProgress ?? []
  checkRows(stageProgress, 'liste des étapes', 'étape', (row) =>
    isString(row.stageId) &&
    isOptional(row.sceneDoneAt, isString) &&
    isOptional(row.validatedByPlacement, isBoolean) &&
    isOptional(row.missionDoneAt, isString),
  )
  // Records des défis (M5b) : absents des sauvegardes plus anciennes, ils valent alors une liste vide.
  const challengeRecords = raw.challengeRecords ?? []
  checkRows(challengeRecords, 'liste des records', 'record', (row) =>
    isString(row.key) &&
    isNumber(row.best) &&
    Array.isArray(row.history) &&
    row.history.every((entry) => isObject(entry) && isString(entry.at) && isNumber(entry.score)),
  )
  // Tests de positionnement (M5c) : absents des sauvegardes plus anciennes, ils valent alors une liste vide.
  const placementLogs = raw.placementLogs ?? []
  const isStringList = (value: unknown) => Array.isArray(value) && value.every(isString)
  checkRows(placementLogs, 'liste des tests de positionnement', 'test de positionnement', (row) =>
    isString(row.at) && isStringList(row.stagesTested) && isStringList(row.knownItemIds) && isStringList(row.validatedStages),
  )
  // Carnet (M6) : mots de l'utilisateur et mots mis de côté, absents des sauvegardes plus anciennes.
  const userItems = raw.userItems ?? []
  checkRows(userItems, 'liste des mots du carnet', 'mot du carnet', (row) =>
    isString(row.id) &&
    row.id.startsWith('user:') &&
    isString(row.es) &&
    isString(row.fr) &&
    (row.level === 'A1' || row.level === 'A2' || row.level === 'B1') &&
    row.source === 'user' &&
    isString(row.createdAt) &&
    isStringList(row.tags) &&
    isStringList(row.accept),
  )
  const hiddenItems = raw.hiddenItems ?? []
  checkRows(hiddenItems, 'liste des mots mis de côté', 'mot mis de côté', (row) => isString(row.itemId) && isString(row.hiddenAt))
  return { ...raw, stageProgress, challengeRecords, placementLogs, userItems, hiddenItems } as unknown as Backup
}
