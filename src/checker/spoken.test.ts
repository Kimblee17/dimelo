import { describe, expect, it } from 'vitest'
import { checkSpoken } from './spoken'

const billete = { answers: ['el billete'], gender: 'm' as const }

describe('checkSpoken', () => {
  it('retient une alternative juste même si la première est fausse', () => {
    const result = checkSpoken(['el valle te', 'el billete', 'el billar'], billete)
    expect(result).toMatchObject({ outcome: 'exact', correct: true, heard: 'el billete', expected: 'el billete' })
  })

  it('préfère exact à typo, et typo à wrong', () => {
    expect(checkSpoken(['el bilete', 'El billete.'], billete)).toMatchObject({ outcome: 'exact', heard: 'El billete.' })
    expect(checkSpoken(['la casa', 'el bilete'], billete)).toMatchObject({ outcome: 'typo', heard: 'el bilete' })
  })

  it('à égalité, garde la première alternative', () => {
    expect(checkSpoken(['la casa', 'el perro'], billete)).toMatchObject({ outcome: 'wrong', heard: 'la casa' })
  })

  it('article manquant : noté comme au clavier', () => {
    expect(checkSpoken(['billete'], billete)).toMatchObject({ outcome: 'article', heard: 'billete' })
  })

  it('ignore les transcriptions vides ; aucune transcription → wrong', () => {
    expect(checkSpoken(['  ', 'el billete'], billete)).toMatchObject({ outcome: 'exact', heard: 'el billete' })
    expect(checkSpoken([], billete)).toMatchObject({ outcome: 'wrong', correct: false, heard: '' })
  })

  it('nombres dictés en chiffres : convertis en lettres, transcription d’origine affichée', () => {
    const result = checkSpoken(['Llego al aeropuerto a las 10'], { answers: ['Llego al aeropuerto a las diez.'] })
    expect(result.outcome).toBe('exact')
    expect(result.heard).toContain('10')
    expect(checkSpoken(['para 2 noches'], { answers: ['para dos noches'] })).toMatchObject({ outcome: 'exact' })
  })

  it('un nombre hors table reste tel quel', () => {
    expect(checkSpoken(['345'], { answers: ['tres'] })).toMatchObject({ outcome: 'wrong', heard: '345' })
  })
})
