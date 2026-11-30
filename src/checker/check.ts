import type { Gender } from '../content/types'
import type { Outcome } from '../shared/types'
import { allowedTypos, levenshtein, normalize, stripAccents } from './normalize'

export type CheckOutcome = Extract<Outcome, 'exact' | 'accent' | 'typo' | 'article' | 'wrong'>

export interface CheckTarget {
  /** Réponse principale en premier, puis les alternatives acceptées. */
  answers: string[]
  /** Renseigné pour les noms : l'article devient obligatoire. */
  gender?: Gender
  /**
   * Réponses fausses même si elles sont proches de l'attendue (conjugaison : les autres
   * personnes du même temps). Comparées sans accents.
   */
  reject?: string[]
}

export interface CheckResult {
  outcome: CheckOutcome
  correct: boolean
  expected: string
}

export const ARTICLES = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'])

function splitArticle(text: string): { article: string | null; rest: string } {
  const [first, ...rest] = text.split(' ')
  if (rest.length > 0 && ARTICLES.has(first)) return { article: first, rest: rest.join(' ') }
  return { article: null, rest: text }
}

/** Même nombre de mots, et chaque mot à une distance tolérée du mot attendu. */
function closeEnough(input: string, target: string): boolean {
  const a = input.split(' ')
  const b = target.split(' ')
  if (a.length !== b.length) return false
  return a.every((word, i) => levenshtein(word, b[i]) <= allowedTypos(b[i].length))
}

export function checkAnswer(rawInput: string, target: CheckTarget): CheckResult {
  const expected = target.answers[0]
  const result = (outcome: CheckOutcome): CheckResult => ({ outcome, correct: outcome !== 'wrong', expected })

  const input = normalize(rawInput)
  if (input === '') return result('wrong')
  const answers = target.answers.map(normalize)
  if (answers.includes(input)) return result('exact')

  const bare = stripAccents(input)
  if (target.reject?.some((r) => stripAccents(normalize(r)) === bare)) return result('wrong')
  const bareAnswers = answers.map(stripAccents)
  if (bareAnswers.includes(bare)) return result('accent')

  if (target.gender) {
    const given = splitArticle(bare)
    for (const answer of bareAnswers) {
      const wanted = splitArticle(answer)
      if (wanted.article && given.article !== wanted.article && closeEnough(given.rest, wanted.rest)) {
        return result('article')
      }
    }
  }

  if (bareAnswers.some((answer) => closeEnough(bare, answer))) return result('typo')
  return result('wrong')
}
