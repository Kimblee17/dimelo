import { checkAnswer, type CheckResult, type CheckTarget } from './check'

export interface SpokenResult extends CheckResult {
  /** Transcription retenue, affichée à l'utilisateur (« Entendu : … »). */
  heard: string
}

/** Verdict d'une vérification ; `uncertain` : l'utilisateur juge lui-même (spec § 4.1, règle 6). */
export interface Verdict {
  outcome: CheckResult['outcome'] | 'uncertain'
}

const RANK: Record<Verdict['outcome'], number> = { exact: 0, accent: 1, article: 2, typo: 2, uncertain: 3, wrong: 4 }

/** Nombres que la reconnaissance transcrit en chiffres (« a las 10 »), écrits en lettres comme dans le contenu. */
const NUMBERS: Record<string, string> = {
  0: 'cero',
  1: 'uno',
  2: 'dos',
  3: 'tres',
  4: 'cuatro',
  5: 'cinco',
  6: 'seis',
  7: 'siete',
  8: 'ocho',
  9: 'nueve',
  10: 'diez',
  11: 'once',
  12: 'doce',
  13: 'trece',
  14: 'catorce',
  15: 'quince',
  16: 'dieciséis',
  17: 'diecisiete',
  18: 'dieciocho',
  19: 'diecinueve',
  20: 'veinte',
  21: 'veintiuno',
  22: 'veintidós',
  23: 'veintitrés',
  24: 'veinticuatro',
  25: 'veinticinco',
  26: 'veintiséis',
  27: 'veintisiete',
  28: 'veintiocho',
  29: 'veintinueve',
  30: 'treinta',
  31: 'treinta y uno',
  40: 'cuarenta',
  50: 'cincuenta',
  60: 'sesenta',
  70: 'setenta',
  80: 'ochenta',
  90: 'noventa',
  100: 'cien',
}

/** Remplace chaque nombre isolé connu par son écriture en lettres ; les autres restent tels quels. */
function spellNumbers(text: string): string {
  return text.replace(/\b\d+\b/g, (digits) => NUMBERS[digits] ?? digits)
}

/**
 * Vérifie une réponse dictée (spec § 4.1, « Voix ») : chaque transcription proposée par la
 * reconnaissance passe par la même vérification (`check`), et la meilleure est retenue. À égalité,
 * la première (la plus probable selon le navigateur) l'emporte.
 */
export function bestSpoken<R extends Verdict>(alternatives: string[], check: (text: string) => R): R & { heard: string } {
  let best: (R & { heard: string }) | null = null
  for (const heard of alternatives) {
    if (heard.trim() === '') continue
    const result = { ...check(spellNumbers(heard)), heard: heard.trim() }
    if (best === null || RANK[result.outcome] < RANK[best.outcome]) best = result
  }
  return best ?? { ...check(''), heard: '' }
}

/** Réponse dictée à un mot, une expression ou une phrase à trous. */
export function checkSpoken(alternatives: string[], target: CheckTarget): SpokenResult {
  return bestSpoken(alternatives, (text) => checkAnswer(text, target))
}
