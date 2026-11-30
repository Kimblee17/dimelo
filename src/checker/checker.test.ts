import { describe, expect, it } from 'vitest'
import { allowedTypos, levenshtein, normalize, stripAccents } from './normalize'
import { checkAnswer, type CheckTarget } from './check'
import { hintFor } from './hint'

describe('normalize', () => {
  it('met en minuscules, retire la ponctuation et les espaces superflus', () => {
    expect(normalize('  ¿Cómo  te LLAMAS? ')).toBe('cómo te llamas')
  })
})

describe('stripAccents', () => {
  it('retire accents, tréma et tilde', () => {
    expect(stripAccents('habitación año pingüino')).toBe('habitacion ano pinguino')
  })
})

describe('levenshtein', () => {
  it('compte les modifications nécessaires', () => {
    expect(levenshtein('maleta', 'maleta')).toBe(0)
    expect(levenshtein('maleta', 'malta')).toBe(1)
    expect(levenshtein('aropurto', 'aeropuerto')).toBe(2)
    expect(levenshtein('', 'abc')).toBe(3)
  })
})

describe('allowedTypos', () => {
  it('dépend de la longueur du mot', () => {
    expect(allowedTypos(4)).toBe(0)
    expect(allowedTypos(5)).toBe(1)
    expect(allowedTypos(8)).toBe(1)
    expect(allowedTypos(9)).toBe(2)
  })
})

describe('checkAnswer', () => {
  const billete: CheckTarget = { answers: ['el billete'], gender: 'm' }

  it('réponse exacte, casse ignorée', () => {
    expect(checkAnswer('El billete', billete)).toEqual({ outcome: 'exact', correct: true, expected: 'el billete' })
  })

  it('accepte les alternatives', () => {
    expect(checkAnswer('disculpe', { answers: ['perdone', 'perdón', 'disculpe'] }).outcome).toBe('exact')
  })

  it('accent manquant : juste mais signalé', () => {
    const r = checkAnswer('la habitacion', { answers: ['la habitación'], gender: 'f' })
    expect(r.outcome).toBe('accent')
    expect(r.correct).toBe(true)
    expect(r.expected).toBe('la habitación')
  })

  it('ñ ↔ n compte comme un accent', () => {
    expect(checkAnswer('el bano', { answers: ['el baño'], gender: 'm' }).outcome).toBe('accent')
  })

  it('une faute de frappe sur un mot de 5 à 8 lettres', () => {
    expect(checkAnswer('el bilete', billete).outcome).toBe('typo')
  })

  it('aucune faute tolérée sur un mot de moins de 5 lettres', () => {
    expect(checkAnswer('el tuxi', { answers: ['el taxi'], gender: 'm' }).outcome).toBe('wrong')
  })

  it('deux fautes tolérées à partir de 9 lettres', () => {
    expect(checkAnswer('el aropurto', { answers: ['el aeropuerto'], gender: 'm' }).outcome).toBe('typo')
  })

  it('article manquant', () => {
    expect(checkAnswer('billete', billete).outcome).toBe('article')
  })

  it('mauvais article', () => {
    expect(checkAnswer('la billete', billete).outcome).toBe('article')
  })

  it("pas de contrôle d'article sans genre", () => {
    expect(checkAnswer('billete', { answers: ['billete'] }).outcome).toBe('exact')
  })

  it('ponctuation ignorée des deux côtés', () => {
    expect(checkAnswer('cómo te llamas', { answers: ['¿cómo te llamas?'] }).outcome).toBe('exact')
  })

  it('réponse vide = fausse', () => {
    expect(checkAnswer('   ', billete).correct).toBe(false)
  })

  it('mauvais mot', () => {
    expect(checkAnswer('el tren', billete)).toEqual({ outcome: 'wrong', correct: false, expected: 'el billete' })
  })
})

describe('hintFor', () => {
  it("garde l'article et dévoile les premières lettres", () => {
    expect(hintFor('el billete', 1)).toBe('el b…')
    expect(hintFor('el billete', 2)).toBe('el bi…')
  })

  it('sans article', () => {
    expect(hintFor('buenos días', 1)).toBe('b…')
  })

  it('conserve « ¿ » / « ¡ » de tête sans les compter comme lettres', () => {
    expect(hintFor('¿cómo te llamas?', 1)).toBe('¿c…')
    expect(hintFor('¿cómo te llamas?', 2)).toBe('¿có…')
    expect(hintFor('¡hola!', 1)).toBe('¡h…')
  })

  it('ignore les espaces de tête ou en double', () => {
    expect(hintFor('  el   billete', 1)).toBe('el b…')
  })

  it('niveau 0 = aucun indice', () => {
    expect(hintFor('el billete', 0)).toBe('')
  })
})

describe('checkAnswer — formes refusées (conjugaison)', () => {
  const tiene: CheckTarget = { answers: ['tiene', 'él tiene'], reject: ['tengo', 'tienes', 'tenemos', 'tenéis', 'tienen'] }

  it('une autre personne du même temps est fausse, même à une lettre près', () => {
    expect(checkAnswer('tienes', tiene).outcome).toBe('wrong')
    expect(checkAnswer('tienen', tiene).outcome).toBe('wrong')
  })

  it('les vraies fautes de frappe et le pronom restent acceptés', () => {
    expect(checkAnswer('tine', tiene).outcome).toBe('typo')
    expect(checkAnswer('él tiene', tiene).outcome).toBe('exact')
    expect(checkAnswer('el tiene', tiene).outcome).toBe('accent')
  })

  it('comparaison sans accents : « estas » est refusé quand « está » est attendu', () => {
    const esta: CheckTarget = { answers: ['está'], reject: ['estoy', 'estás', 'estamos', 'estáis', 'están'] }
    expect(checkAnswer('estas', esta).outcome).toBe('wrong')
    expect(checkAnswer('esta', esta).outcome).toBe('accent')
  })
})
