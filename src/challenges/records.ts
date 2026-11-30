/** Record d'un défi : meilleur score et historique des essais (spec § 9). */
export interface ChallengeRecord {
  key: string
  best: number
  history: { at: string; score: number }[]
}

/** Essais conservés par défi. */
export const RECORD_HISTORY = 50
/** Essais montrés pour la tendance (spec § 7). */
export const TREND_TRIES = 7

/** Ajoute un essai : le record ne baisse jamais, l'historique garde les 50 derniers essais. */
export function addScore(record: ChallengeRecord | undefined, key: string, score: number, at: string): ChallengeRecord {
  return {
    key,
    best: Math.max(record?.best ?? 0, score),
    history: [...(record?.history ?? []), { at, score }].slice(-RECORD_HISTORY),
  }
}

/** Scores des 7 derniers essais, du plus ancien au plus récent. */
export function recentScores(record: ChallengeRecord): number[] {
  return record.history.slice(-TREND_TRIES).map((entry) => entry.score)
}

/** Parmi des clés de record, celle jouée il y a le plus longtemps (jamais jouée d'abord, puis l'ordre donné). */
export function leastRecentlyPlayed(keys: string[], records: ReadonlyMap<string, ChallengeRecord>): string | undefined {
  const lastAt = (key: string) => records.get(key)?.history.at(-1)?.at ?? ''
  return keys.reduce<string | undefined>((best, key) => (best === undefined || lastAt(key) < lastAt(best) ? key : best), undefined)
}
