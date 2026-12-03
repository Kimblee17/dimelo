import type { Item, Person, Tense, Verb } from './types'

export const TENSES: Tense[] = ['presente', 'perfecto', 'indefinido', 'imperfecto', 'futuro', 'condicional', 'subjuntivo']

/** Temps introduits par la saison 2 : leurs cartes sont de niveau B1, quel que soit le verbe (saison 2 § 2). */
export const B1_TENSES: ReadonlySet<Tense> = new Set(['imperfecto', 'futuro', 'condicional', 'subjuntivo'])

export const TENSE_LABELS: Record<Tense, string> = {
  presente: 'présent',
  perfecto: 'passé composé',
  indefinido: 'passé simple (indefinido)',
  imperfecto: 'imparfait',
  futuro: 'futur',
  condicional: 'conditionnel',
  subjuntivo: 'subjonctif présent',
}

/** Libellé affiché et pronoms acceptés devant la forme, pour chaque personne. */
export const PERSONS: { label: string; pronouns: string[] }[] = [
  { label: 'yo', pronouns: ['yo'] },
  { label: 'tú', pronouns: ['tú'] },
  { label: 'él / ella / usted', pronouns: ['él', 'ella', 'usted'] },
  { label: 'nosotros', pronouns: ['nosotros', 'nosotras'] },
  { label: 'vosotros', pronouns: ['vosotros', 'vosotras'] },
  { label: 'ellos / ellas / ustedes', pronouns: ['ellos', 'ellas', 'ustedes'] },
]

export const PERSON_COUNT = PERSONS.length

/** Identifiant de l'item de conjugaison d'un verbe à un temps. */
export const verbItemId = (verbId: string, tense: Tense) => `verb:${verbId}:${tense}`

/** Un item de conjugaison par couple (verbe, temps) (spec § 5.1). */
export function verbItems(verb: Verb): Item[] {
  return TENSES.map((tense) => ({
    id: verbItemId(verb.id, tense),
    kind: 'verb',
    es: verb.infinitive,
    fr: `${verb.fr} — ${TENSE_LABELS[tense]}`,
    accept: [],
    level: B1_TENSES.has(tense) ? 'B1' : verb.level,
    stageId: verb.stageId,
    tags: [...verb.tags, tense, `${tense}-${verb.irregular ? 'irregular' : 'regular'}`],
    source: 'core',
    verb: { verbId: verb.id, tense },
  }))
}

/** Forme attendue et pronoms acceptés devant elle. */
export function conjugated(verb: Verb, tense: Tense, person: Person): { form: string; pronouns: string[] } {
  return { form: verb.forms[tense][person], pronouns: PERSONS[person].pronouns }
}

/** Un item de conjugaison est glissé tous les VERB_EVERY items de son étape. */
export const VERB_EVERY = 5

/**
 * Intercale les items de conjugaison parmi les autres items d'une même étape, pour que les
 * verbes arrivent tôt dans le voyage plutôt qu'après tout le vocabulaire de l'étape.
 */
export function interleave(items: Item[], verbs: Item[], every = VERB_EVERY): Item[] {
  const result: Item[] = []
  let next = 0
  items.forEach((item, index) => {
    result.push(item)
    if ((index + 1) % every === 0 && next < verbs.length) result.push(verbs[next++])
  })
  return [...result, ...verbs.slice(next)]
}
