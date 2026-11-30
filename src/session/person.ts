import type { Person } from '../content/types'

/** Poids d'une personne ratée `n` fois : 1 + 2n (spec § 5.1, « en favorisant celles qui ont été le plus ratées »). */
const weight = (errors: number) => 1 + 2 * Math.max(0, errors)

/** Tire une personne au hasard (`random` dans [0, 1[), en favorisant les plus ratées. */
export function pickPerson(errors: readonly number[] | undefined, random: () => number): Person {
  const weights = Array.from({ length: 6 }, (_, person) => weight(errors?.[person] ?? 0))
  let draw = random() * weights.reduce((sum, w) => sum + w, 0)
  for (let person = 0; person < 6; person++) {
    draw -= weights[person]
    if (draw < 0) return person as Person
  }
  return 5
}

/** Compte des erreurs par personne après une réponse : +1 si ratée, −1 (sans descendre sous 0) si réussie. */
export function updatePersonErrors(errors: readonly number[] | undefined, person: Person, failed: boolean): number[] {
  const next = Array.from({ length: 6 }, (_, p) => errors?.[p] ?? 0)
  next[person] = failed ? next[person] + 1 : Math.max(0, next[person] - 1)
  return next
}
