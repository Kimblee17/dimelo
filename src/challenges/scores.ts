import { ARTICLES } from '../checker/check'
import { allowedTypos, levenshtein, normalize, stripAccents } from '../checker/normalize'
import type { HintLevel, Outcome } from '../shared/types'

/** Durée de la rafale (spec § 7). */
export const BURST_MS = 45_000
/** Points d'une forme juste du contre-la-montre, avant combo. */
export const CONJUGATION_POINTS = 10
/** Bonus de temps : 1 point par seconde gagnée sous 10 s par forme. */
export const CONJUGATION_TARGET_MS = 10_000
/** Temps par réplique de la scène express. */
export const EXPRESS_LINE_MS = 20_000
/** Points d'une réplique juste de la scène express, avant bonus de temps. */
export const EXPRESS_POINTS = 10

/** Une réponse chronométrée d'un défi. */
export interface TimedAnswer {
  correct: boolean
  ms: number
}

/** Réponse qui rapporte des points : juste, sans indice (les défis ne portent que sur des acquis). */
export function challengeCorrect(outcome: Outcome, hint: HintLevel): boolean {
  return outcome !== 'wrong' && outcome !== 'skipped' && hint === 0
}

/** 1 point par seconde entière gagnée sous la limite. */
const timeBonus = (ms: number, limitMs: number) => Math.max(0, Math.floor((limitMs - ms) / 1000))

/** Multiplicateur d'une forme juste : ×2 à partir de 3 justes d'affilée, ×3 à partir de 6. */
export function comboOf(streak: number): 1 | 2 | 3 {
  if (streak >= 6) return 3
  if (streak >= 3) return 2
  return 1
}

/** Score et série en cours du contre-la-montre. */
export function conjugationTally(answers: TimedAnswer[]): { score: number; streak: number } {
  let score = 0
  let streak = 0
  for (const answer of answers) {
    if (!answer.correct) {
      streak = 0
      continue
    }
    streak += 1
    score += CONJUGATION_POINTS * comboOf(streak) + timeBonus(answer.ms, CONJUGATION_TARGET_MS)
  }
  return { score, streak }
}

/** Réplique qui rapporte des points : juste et donnée dans les 20 s. */
export const expressLineScores = (line: TimedAnswer) => line.correct && line.ms <= EXPRESS_LINE_MS

/** Scène express : 10 points par réplique juste dans les temps, plus le bonus de temps. */
export function expressScore(lines: TimedAnswer[]): number {
  return lines.reduce((score, line) => (expressLineScores(line) ? score + EXPRESS_POINTS + timeBonus(line.ms, EXPRESS_LINE_MS) : score), 0)
}

/** Un mot acceptable dans une rafale : l'item et ses formes acceptées. */
export interface BurstWord {
  itemId: string
  answers: string[]
}

/** Forme comparée : minuscules, sans ponctuation ni accents, sans article en tête. */
function core(text: string): string {
  const words = stripAccents(normalize(text)).split(' ')
  return words.length > 1 && ARTICLES.has(words[0]) ? words.slice(1).join(' ') : words.join(' ')
}

const close = (given: string, wanted: string) => {
  const a = given.split(' ')
  const b = wanted.split(' ')
  return a.length === b.length && a.every((word, i) => levenshtein(word, b[i]) <= allowedTypos(b[i].length))
}

/**
 * Item cité par une entrée de rafale, ou `undefined`. L'article est facultatif, les accents et
 * les fautes de frappe sont tolérés comme ailleurs (spec § 4.1).
 */
export function matchBurstWord(input: string, words: BurstWord[]): string | undefined {
  const given = core(input)
  if (given === '') return undefined
  const exact = words.find((word) => word.answers.some((answer) => core(answer) === given))
  if (exact) return exact.itemId
  return words.find((word) => word.answers.some((answer) => close(given, core(answer))))?.itemId
}
