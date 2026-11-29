const PUNCTUATION = /[¿¡.,!?;:"«»…()—–-]/g

/** Minuscules, ponctuation retirée, espaces normalisés. Les accents sont conservés. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(PUNCTUATION, ' ').replace(/\s+/g, ' ').trim()
}

/** Retire accents, tréma et tilde (ñ → n). */
export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[b.length]
}

/** Fautes de frappe tolérées selon la longueur du mot attendu (spec § 4.1). */
export function allowedTypos(length: number): number {
  if (length >= 9) return 2
  if (length >= 5) return 1
  return 0
}
