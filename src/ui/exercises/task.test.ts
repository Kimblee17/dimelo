import { describe, expect, it } from 'vitest'
import { normalize, stripAccents } from '../../checker/normalize'
import { loadContent } from '../../content'
import type { Person } from '../../content/types'
import { PERSONS, TENSES } from '../../content/verbs'
import { buildTask, conjugationTarget, playableExercise } from './task'

const content = loadContent()
const item = (id: string) => content.itemsById.get(id)!
const tener = content.verbsById.get('tener')!

describe('playableExercise', () => {
  it('redescend vers l’exercice disponible quand le contenu manque', () => {
    const plain = { ...item('madrid:el-billete'), situations: undefined, sentences: undefined }
    expect(playableExercise(item('madrid:el-billete'), 'situation')).toBe('situation')
    expect(playableExercise({ ...item('madrid:el-billete'), situations: undefined }, 'situation')).toBe('sentence')
    expect(playableExercise(plain, 'sentence')).toBe('cloze')
    expect(playableExercise({ ...plain, cloze: undefined }, 'cloze')).toBe('word')
    expect(playableExercise(item('verb:tener:presente'), 'conjugation')).toBe('word')
    expect(playableExercise(item('verb:tener:presente'), 'conjugation', tener)).toBe('conjugation')
  })
})

describe('buildTask — conjugaison', () => {
  const task = buildTask(item('verb:tener:presente'), 'conjugation', { verb: tener, person: 3, variant: 0 })

  it('consigne et réponse', () => {
    expect(task.prompt).toEqual({ kind: 'conjugation', infinitive: 'tener', person: 'nosotros', tense: 'présent', fr: 'avoir' })
    expect(task.answer).toBe('tenemos')
  })

  it('la forme seule ou avec son pronom est juste ; une autre personne est fausse', () => {
    expect(task.check('tenemos').outcome).toBe('exact')
    expect(task.check('nosotras tenemos').outcome).toBe('exact')
    expect(task.check('tenéis').outcome).toBe('wrong')
    expect(task.check('nosotros tienen').outcome).toBe('wrong')
    expect(task.check('tenemo').outcome).toBe('typo')
  })

  it('à l’oral, la meilleure transcription est retenue', () => {
    expect(task.checkSpoken(['tenéis', 'tenemos'])).toMatchObject({ outcome: 'exact', heard: 'tenemos' })
  })

  it('l’indice porte sur le mot du verbe, pas sur l’auxiliaire', () => {
    expect(buildTask(item('verb:tener:perfecto'), 'conjugation', { verb: tener, person: 0, variant: 0 }).hintSource).toBe('tenido')
  })
})

describe('buildTask — verbe pronominal', () => {
  const llamarse = content.verbsById.get('llamarse')!
  const at = (person: 0 | 1 | 2) => buildTask(item('verb:llamarse:presente'), 'conjugation', { verb: llamarse, person, variant: 0 })

  it('la terminaison d’une autre personne est fausse, pas une faute de frappe', () => {
    expect(at(0).check('me llama').outcome).toBe('wrong')
    expect(at(0).check('yo me llama').outcome).toBe('wrong')
    expect(at(1).check('te llama').outcome).toBe('wrong')
    expect(at(2).check('se llamas').outcome).toBe('wrong')
    expect(at(2).check('se llamo').outcome).toBe('wrong')
  })

  it('la forme attendue reste juste ; une vraie faute reste une faute de frappe', () => {
    expect(at(0).check('me llamo').outcome).toBe('exact')
    expect(at(0).check('yo me llamo').outcome).toBe('exact')
    expect(at(0).check('me lamo').outcome).toBe('typo')
  })

  it('l’indice porte sur le verbe, pas sur le pronom', () => {
    expect(at(0).hintSource).toBe('llamo')
  })
})

describe('conjugationTarget — garde', () => {
  it('aucune réponse refusée n’est égale à une réponse acceptée, pour chaque verbe, temps et personne', () => {
    const bare = (text: string) => stripAccents(normalize(text))
    for (const verb of content.verbsById.values()) {
      for (const tense of TENSES) {
        PERSONS.forEach((_, person) => {
          const target = conjugationTarget(verb, tense, person as Person)
          const accepted = new Set(target.answers.map(bare))
          const clash = (target.reject ?? []).filter((r) => accepted.has(bare(r)))
          expect(clash, `${verb.id} ${tense} ${person}`).toEqual([])
        })
      }
    }
  })
})

describe('contenu de Madrid — mots-clés et réponses courantes', () => {
  const situation = (id: string, input: string) => buildTask(item(id), 'situation', { variant: 0 }).check(input).outcome

  it('synonymes courants en Espagne : réponse soumise au jugement, pas fausse', () => {
    expect(situation('madrid:la-habitacion', 'Un cuarto para dos noches')).toBe('uncertain')
    expect(situation('madrid:lo-siento', 'Disculpe, no hablo alemán')).toBe('uncertain')
    expect(situation('madrid:hola', 'Buenas, muy bien')).toBe('uncertain')
    expect(situation('madrid:estoy-de-vacaciones', 'Estoy de vacaciones')).not.toBe('wrong')
    expect(situation('madrid:la-maleta', 'He perdido mi maleta')).not.toBe('wrong')
  })

  it('nombre tapé en chiffres', () => {
    expect(situation('madrid:la-habitacion', 'Una habitación para 2 noches')).toBe('uncertain')
  })
})

describe('buildTask — phrase et situation', () => {
  it('phrase : consigne en français, modèle espagnol, tournure proche jugée par l’utilisateur', () => {
    const task = buildTask(item('madrid:la-reserva'), 'sentence', { variant: 0 })
    expect(task.prompt).toEqual({ kind: 'sentence', fr: "J'ai une réservation." })
    expect(task.answer).toBe('Tengo una reserva.')
    expect(task.check('tengo una reserva').outcome).toBe('exact')
    expect(task.check('Yo tengo la reserva').outcome).toBe('uncertain')
  })

  it('situation : réplique lue à l’affichage, mots-clés manquants signalés', () => {
    const task = buildTask(item('madrid:la-habitacion'), 'situation', { variant: 0 })
    expect(task.spokenPrompt).toBe('Buenas tardes, ¿qué desea?')
    expect(task.check('Quiero una habitación doble para dos noches')).toMatchObject({ outcome: 'uncertain' })
    expect(task.check('Quiero una habitación')).toMatchObject({ outcome: 'wrong', missing: ['dos noches'] })
  })
})
