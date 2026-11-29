import type { HintLevel } from '../shared/types'
import { ARTICLES } from './check'

/**
 * Indice : l'article éventuel, puis les `level` premières lettres du mot suivant.
 * La ponctuation de tête (« ¿ », « ¡ ») est conservée mais ne compte pas comme lettre : `¿c…`.
 */
export function hintFor(answer: string, level: HintLevel): string {
  if (level === 0) return ''
  const words = answer.trim().split(/\s+/)
  const start = words.length > 1 && ARTICLES.has(words[0].toLowerCase()) ? 1 : 0
  const word = words[start]
  const lead = /^[¿¡]*/.exec(word)![0]
  const shown = `${lead}${word.slice(lead.length, lead.length + level)}…`
  return [...words.slice(0, start), shown].join(' ')
}
