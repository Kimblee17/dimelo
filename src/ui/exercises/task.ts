import { checkAnswer, type CheckTarget } from '../../checker/check'
import { normalize, stripAccents } from '../../checker/normalize'
import { checkSentence, checkSituation } from '../../checker/production'
import { bestSpoken, type Verdict } from '../../checker/spoken'
import { fillBlank } from '../../content/fill'
import type { Item, Person, Tense, Verb } from '../../content/types'
import { conjugated, PERSONS, TENSE_LABELS } from '../../content/verbs'
import type { ExerciseType } from '../../shared/types'

export type CardExercise = Exclude<ExerciseType, 'burst'>

/** Ce que la carte affiche avant la réponse. */
export type Prompt =
  | { kind: 'word'; fr: string; withArticle: boolean }
  | { kind: 'cloze'; before: string; after: string; fr: string }
  | { kind: 'conjugation'; infinitive: string; person: string; tense: string; fr: string }
  | { kind: 'sentence'; fr: string }
  | { kind: 'situation'; npc: string; instruction: string }

/** Verdict d'une réponse, avec les mots-clés manquants pour une situation. */
export interface TaskVerdict extends Verdict {
  missing?: string[]
}

/** Un exercice prêt à jouer : consigne, réponse attendue et vérification. */
export interface Task {
  exercise: CardExercise
  prompt: Prompt
  /** Réponse attendue, affichée et lue après la réponse. */
  answer: string
  /** Texte dont l'indice révèle les premières lettres. */
  hintSource: string
  /** Texte lu dès l'affichage (réplique du personnage d'une situation). */
  spokenPrompt?: string
  /** Autres réponses justes prévues par le contenu (phrase) : transmises à la correction fine. */
  accepted?: string[]
  /** Mots-clés attendus, chaque groupe donnant ses variantes (situation) : transmis à la correction fine. */
  keywords?: string[][]
  check(input: string): TaskVerdict
  checkSpoken(alternatives: string[]): TaskVerdict & { heard: string }
}

export interface TaskOptions {
  /** Verbe de l'item, pour une conjugaison. */
  verb?: Verb
  /** Personne interrogée, pour une conjugaison. */
  person?: Person
  /** Phrase à trous, phrase ou situation à utiliser parmi celles de l'item. */
  variant: number
}

const pick = <T>(list: T[], variant: number): T => list[Math.abs(Math.trunc(variant)) % list.length]

/**
 * Exercice réellement jouable pour cet item : si le contenu manque (contenu modifié depuis la
 * composition de la session), on redescend vers l'exercice du palier inférieur.
 */
export function playableExercise(item: Item, exercise: ExerciseType, verb?: Verb): CardExercise {
  if (exercise === 'conjugation' && verb) return 'conjugation'
  if (exercise === 'situation' && item.situations?.length) return 'situation'
  if ((exercise === 'situation' || exercise === 'sentence') && item.sentences?.length) return 'sentence'
  if (exercise !== 'word' && exercise !== 'conjugation' && item.cloze?.length) return 'cloze'
  return 'word'
}

/** Vérification fondée sur une cible (mot, phrase à trous, conjugaison). */
function targetChecks(target: CheckTarget): Pick<Task, 'check' | 'checkSpoken'> {
  return {
    check: (input) => checkAnswer(input, target),
    checkSpoken: (alternatives) => bestSpoken(alternatives, (text) => checkAnswer(text, target)),
  }
}

const bare = (text: string) => stripAccents(normalize(text))
const lastWord = (text: string) => text.trim().split(/\s+/).at(-1)!

/**
 * Formes du même temps aux autres personnes : fausses. Pour un verbe pronominal, le pronom réfléchi
 * de la forme attendue suivi de la terminaison d'une autre personne (« me llama » pour « me llamo »)
 * l'est aussi. Chaque forme est refusée seule ou précédée d'un pronom sujet.
 */
function otherPersons(verb: Verb, tense: Tense, form: string): string[] {
  const pronouns = PERSONS.flatMap((p) => p.pronouns)
  const head = form.trim().split(/\s+/).slice(0, -1)
  const wrong = verb.forms[tense]
    .filter((other) => bare(other) !== bare(form))
    .flatMap((other) =>
      bare(lastWord(other)) !== bare(lastWord(form)) && head.length > 0 ? [other, [...head, lastWord(other)].join(' ')] : [other],
    )
  return wrong.flatMap((other) => [other, ...pronouns.map((pronoun) => `${pronoun} ${other}`)])
}

/** Cible de vérification d'une conjugaison : la forme, seule ou avec son pronom ; les autres personnes sont fausses. */
export function conjugationTarget(verb: Verb, tense: Tense, person: Person): CheckTarget {
  const { form, pronouns } = conjugated(verb, tense, person)
  const answers = [form, ...pronouns.map((pronoun) => `${pronoun} ${form}`)]
  const accepted = new Set(answers.map(bare))
  // Garde : une réponse acceptée n'est jamais refusée.
  return { answers, reject: [...new Set(otherPersons(verb, tense, form))].filter((r) => !accepted.has(bare(r))) }
}

export function buildTask(item: Item, requested: ExerciseType, { verb, person = 0, variant }: TaskOptions): Task {
  const exercise = playableExercise(item, requested, verb)

  if (exercise === 'conjugation') {
    const tense = item.verb!.tense
    const target = conjugationTarget(verb!, tense, person)
    const form = target.answers[0]
    return {
      exercise,
      prompt: { kind: 'conjugation', infinitive: verb!.infinitive, person: PERSONS[person].label, tense: TENSE_LABELS[tense], fr: verb!.fr },
      answer: form,
      // L'indice porte sur le mot du verbe, pas sur le pronom réfléchi ni l'auxiliaire.
      hintSource: lastWord(form),
      ...targetChecks(target),
    }
  }

  if (exercise === 'situation') {
    const situation = pick(item.situations!, variant)
    const check = (input: string) => checkSituation(input, situation)
    return {
      exercise,
      prompt: { kind: 'situation', npc: situation.promptEs, instruction: situation.promptFr },
      answer: situation.modelEs,
      hintSource: situation.modelEs,
      spokenPrompt: situation.promptEs,
      keywords: situation.keywords,
      check,
      checkSpoken: (alternatives) => bestSpoken(alternatives, check),
    }
  }

  if (exercise === 'sentence') {
    const sentence = pick(item.sentences!, variant)
    const check = (input: string) => checkSentence(input, sentence)
    return {
      exercise,
      prompt: { kind: 'sentence', fr: sentence.fr },
      answer: sentence.es,
      hintSource: sentence.es,
      accepted: sentence.accept,
      check,
      checkSpoken: (alternatives) => bestSpoken(alternatives, check),
    }
  }

  if (exercise === 'cloze') {
    const cloze = pick(item.cloze!, variant)
    const answers = [cloze.answer, ...(cloze.accept ?? [])]
    const [before, after] = cloze.es.split('___')
    return {
      exercise,
      prompt: { kind: 'cloze', before, after, fr: cloze.fr },
      answer: fillBlank(cloze.es, cloze.answer),
      hintSource: cloze.answer,
      // La phrase entière est acceptée aussi (utile à l'oral).
      ...targetChecks({ answers: [...answers, ...answers.map((answer) => fillBlank(cloze.es, answer))] }),
    }
  }

  return {
    exercise,
    prompt: { kind: 'word', fr: item.fr, withArticle: item.gender !== undefined },
    answer: item.es,
    hintSource: item.es,
    ...targetChecks({ answers: [item.es, ...item.accept], gender: item.gender }),
  }
}
