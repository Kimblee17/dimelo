import { describe, expect, it } from 'vitest'
import { loadContent } from '../../content'
import { buildTask, playableExercise } from './task'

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
