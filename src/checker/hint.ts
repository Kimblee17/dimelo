import type { HintLevel } from '../shared/types'
import { ARTICLES } from './check'

/** Indice : l'article éventuel, puis les `level` premières lettres du mot suivant. */
export function hintFor(answer: string, level: HintLevel): string {
  if (level === 0) return ''
  const words = answer.split(' ')
  const start = words.length > 1 && ARTICLES.has(words[0].toLowerCase()) ? 1 : 0
  const shown = `${words[start].slice(0, level)}…`
  return [...words.slice(0, start), shown].join(' ')
}
