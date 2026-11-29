import { checkAnswer, type CheckResult, type CheckTarget } from './check'

export interface SpokenResult extends CheckResult {
  /** Transcription retenue, affichée à l'utilisateur (« Entendu : … »). */
  heard: string
}

const RANK: Record<CheckResult['outcome'], number> = { exact: 0, accent: 1, article: 2, typo: 2, wrong: 3 }

/**
 * Vérifie une réponse dictée (spec § 4.1, « Voix ») : chaque transcription proposée par la
 * reconnaissance passe par les mêmes règles, et la meilleure est retenue. À égalité, la
 * première (la plus probable selon le navigateur) l'emporte.
 */
export function checkSpoken(alternatives: string[], target: CheckTarget): SpokenResult {
  let best: SpokenResult | null = null
  for (const heard of alternatives) {
    if (heard.trim() === '') continue
    const result = { ...checkAnswer(heard, target), heard: heard.trim() }
    if (best === null || RANK[result.outcome] < RANK[best.outcome]) best = result
  }
  return best ?? { ...checkAnswer('', target), heard: '' }
}
