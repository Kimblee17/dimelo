import type { Person, StageId } from '../content/types'

/** Les trois défis, dans l'ordre de la rotation (spec § 7). */
export type ChallengeKind = 'burst' | 'conjugation' | 'express'

export const ROTATION: readonly ChallengeKind[] = ['burst', 'conjugation', 'express']

/** Une forme du contre-la-montre : un item de conjugaison et la personne demandée. */
export interface ConjugationForm {
  itemId: string
  person: Person
}

/**
 * Défi prévu pour une session. Il est enregistré avec les étapes : une session reprise le
 * retrouve à l'identique.
 */
export type PlannedChallenge =
  /** `itemIds` : mots du thème acceptés ; `known` : ceux au palier 2 ou plus, montrés s'ils n'ont pas été cités. */
  | { kind: 'burst'; tag: string; itemIds: string[]; known: string[] }
  | { kind: 'conjugation'; forms: ConjugationForm[] }
  | { kind: 'express'; stageId: StageId }
  /** Scène d'étape disponible et pas encore réussie : elle remplace le défi du jour (spec § 6). */
  | { kind: 'scene'; stageId: StageId }

/** Défi qui donne un score et un record (tous sauf la scène d'étape). */
export type ScoredChallenge = Exclude<PlannedChallenge, { kind: 'scene' }>

/** Défis à essayer, dans l'ordre : celui qui suit le dernier joué, puis les suivants (spec § 7). */
export function rotationAfter(last?: ChallengeKind): ChallengeKind[] {
  const start = last === undefined ? 0 : (ROTATION.indexOf(last) + 1) % ROTATION.length
  return ROTATION.map((_, i) => ROTATION[(start + i) % ROTATION.length])
}

/** Clé du record : par thème pour la rafale, global pour la conjugaison, par scène pour la scène express. */
export function recordKey(challenge: ScoredChallenge): string {
  switch (challenge.kind) {
    case 'burst':
      return `burst:${challenge.tag}`
    case 'conjugation':
      return 'conjugation'
    case 'express':
      return `express:${challenge.stageId}`
  }
}

/** Nombre de formes du contre-la-montre. */
export const CONJUGATION_FORMS = 10

/**
 * Tire les formes du contre-la-montre : les verbes à tour de rôle, dans un ordre mélangé, et une
 * personne différente à chaque retour d'un même item.
 */
export function drawConjugationForms(itemIds: string[], random: () => number, count = CONJUGATION_FORMS): ConjugationForm[] {
  const shuffled = [...itemIds]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  const lastPerson = new Map<string, Person>()
  const forms: ConjugationForm[] = []
  for (let i = 0; i < count && shuffled.length > 0; i++) {
    const itemId = shuffled[i % shuffled.length]
    const previous = lastPerson.get(itemId)
    const person = (previous === undefined ? Math.floor(random() * 6) : (previous + 1 + Math.floor(random() * 5)) % 6) as Person
    lastPerson.set(itemId, person)
    forms.push({ itemId, person })
  }
  return forms
}
