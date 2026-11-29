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
    isString(row.itemId) && isObject(row.card) && isString(row.card.dueAt) && isRating(row.ladder) && isString(row.introducedAt),
  )
  checkRows(raw.reviewLogs, 'liste des réponses', 'réponse', (row) =>
    isString(row.itemId) && isString(row.sessionId) && isString(row.at) && isRating(row.rating) && isNumber(row.ms),
  )
  checkRows(raw.sessionLogs, 'liste des sessions', 'session', (row) => isString(row.id) && isString(row.startedAt) && isTargetMin(row.targetMin))
  if (raw.settings !== null && !(isObject(raw.settings) && raw.settings.id === 'settings' && isTargetMin(raw.settings.targetMin))) {
    throw new BackupError('Sauvegarde endommagée : réglages invalides.')
  }
  return raw as unknown as Backup
}
