/** Mots d'un thème au palier 2 ou plus pour ouvrir sa rafale (spec § 7). */
export const BURST_MIN_READY = 10
/** Verbes introduits, dans un temps débloqué, pour ouvrir le contre-la-montre (spec § 7). */
export const CONJUGATION_MIN_VERBS = 5
const READY_LEVEL = 2

/** Un mot connu de l'utilisateur, avec ses thèmes. */
export interface ThemedWord {
  tags: string[]
  ladder: number
}

/**
 * Thèmes ouverts à la rafale : au moins 10 mots au palier 2 ou plus. Les plus fournis d'abord,
 * puis dans l'ordre d'apparition.
 */
export function burstThemes(words: ThemedWord[]): string[] {
  const ready = new Map<string, number>()
  for (const word of words) {
    if (word.ladder < READY_LEVEL) continue
    for (const tag of word.tags) ready.set(tag, (ready.get(tag) ?? 0) + 1)
  }
  return [...ready]
    .filter(([, count]) => count >= BURST_MIN_READY)
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag)
}

/** Contre-la-montre ouvert : au moins 5 verbes différents introduits dans un temps débloqué. */
export function conjugationOpen(verbIds: string[]): boolean {
  return new Set(verbIds).size >= CONJUGATION_MIN_VERBS
}
