import { checkAnswer, type CheckResult } from './check'
import { allowedTypos, levenshtein, normalize, stripAccents } from './normalize'
import { spellNumbers } from './numbers'

/** Résultat d'une production libre (phrase, situation) ; `uncertain` : l'utilisateur juge lui-même. */
export interface ProductionResult {
  outcome: CheckResult['outcome'] | 'uncertain'
  /** Modèle affiché après la réponse. */
  expected: string
  /** Premier mot-clé de chaque groupe absent de la réponse (situations). */
  missing: string[]
}

const wordsOf = (text: string) => stripAccents(normalize(text)).split(' ').filter((w) => w !== '')
const near = (word: string, wanted: string) => levenshtein(word, wanted) <= allowedTypos(wanted.length)

/** Le mot-clé (un ou plusieurs mots) figure-t-il dans la réponse, sans accents, fautes de frappe tolérées mot à mot ? */
export function containsKeyword(answerWords: string[], keyword: string): boolean {
  const wanted = wordsOf(keyword)
  if (wanted.length === 0) return false
  for (let start = 0; start + wanted.length <= answerWords.length; start++) {
    if (wanted.every((word, i) => near(answerWords[start + i], word))) return true
  }
  return false
}

/** Groupes de synonymes dont aucun mot-clé n'apparaît ; on renvoie le premier mot-clé de chacun. */
export function missingKeywords(input: string, groups: string[][]): string[] {
  const answerWords = wordsOf(input)
  return groups.filter((group) => !group.some((keyword) => containsKeyword(answerWords, keyword))).map((group) => group[0])
}

/**
 * Réponse en situation (spec § 4.1, règle 6) : juste si elle correspond au modèle (accents et
 * fautes de frappe tolérés comme ailleurs) ; sinon incertaine si tous les groupes de mots-clés
 * sont présents (l'utilisateur juge en voyant le modèle), fausse s'il en manque. Les nombres
 * tapés en chiffres sont lus comme écrits en lettres, comme dans le contenu.
 */
export function checkSituation(rawInput: string, situation: { keywords: string[][]; modelEs: string }): ProductionResult {
  const input = spellNumbers(rawInput)
  const typed = checkAnswer(input, { answers: [situation.modelEs] })
  if (typed.correct) return { outcome: typed.outcome, expected: situation.modelEs, missing: [] }
  if (input.trim() === '') return { outcome: 'wrong', expected: situation.modelEs, missing: [] }
  const missing = missingKeywords(input, situation.keywords)
  return { outcome: missing.length === 0 ? 'uncertain' : 'wrong', expected: situation.modelEs, missing }
}

/** Part des mots du modèle à partir de laquelle une traduction différente est jugée par l'utilisateur. */
export const SENTENCE_OVERLAP = 0.5

/**
 * Traduction de phrase (spec § 4.1, règle 6) : juste si elle correspond à une réponse acceptée.
 * Sinon, une phrase qui reprend au moins la moitié des mots d'un modèle est incertaine (une autre
 * tournure peut être correcte) ; en dessous, elle est fausse. Nombres en chiffres : comme ci-dessus.
 */
export function checkSentence(rawInput: string, sentence: { es: string; accept: string[] }): ProductionResult {
  const input = spellNumbers(rawInput)
  const answers = [sentence.es, ...sentence.accept]
  const typed = checkAnswer(input, { answers })
  if (typed.correct) return { outcome: typed.outcome, expected: sentence.es, missing: [] }
  const given = wordsOf(input)
  const overlap = Math.max(
    ...answers.map((answer) => {
      const model = wordsOf(answer)
      return model.filter((word) => given.some((g) => near(g, word))).length / model.length
    }),
  )
  return { outcome: given.length > 0 && overlap >= SENTENCE_OVERLAP ? 'uncertain' : 'wrong', expected: sentence.es, missing: [] }
}
