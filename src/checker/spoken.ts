import { checkAnswer, type CheckResult, type CheckTarget } from './check'
import { spellNumbers } from './numbers'

export interface SpokenResult extends CheckResult {
  /** Transcription retenue, affichée à l'utilisateur (« Entendu : … »). */
  heard: string
}

/** Verdict d'une vérification ; `uncertain` : l'utilisateur juge lui-même (spec § 4.1, règle 6). */
export interface Verdict {
  outcome: CheckResult['outcome'] | 'uncertain'
}

const RANK: Record<Verdict['outcome'], number> = { exact: 0, accent: 1, article: 2, typo: 2, uncertain: 3, wrong: 4 }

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
