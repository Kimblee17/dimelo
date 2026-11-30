import { describe, expect, it } from 'vitest'
import { checkSentence, checkSituation, missingKeywords } from './production'
import { bestSpoken } from './spoken'

const room = {
  keywords: [['habitacion', 'cuarto'], ['dos noches']],
  modelEs: 'Una habitación para dos noches, por favor.',
}

describe('missingKeywords', () => {
  it('cherche chaque groupe de synonymes, sans accents, expressions de plusieurs mots comprises', () => {
    expect(missingKeywords('Quiero una habitación para dos noches', room.keywords)).toEqual([])
    expect(missingKeywords('Un cuarto, dos noches', room.keywords)).toEqual([])
    expect(missingKeywords('Una habitacion por favor', room.keywords)).toEqual(['dos noches'])
  })

  it('tolère une faute de frappe par mot-clé assez long', () => {
    expect(missingKeywords('una habitasion para dos noches', room.keywords)).toEqual([])
  })

  it('ne confond pas un mot-clé avec un morceau de mot', () => {
    expect(missingKeywords('dosnoches', [['dos noches']])).toEqual(['dos noches'])
  })
})

describe('checkSituation', () => {
  it('modèle reproduit : juste, avec les tolérances habituelles', () => {
    expect(checkSituation('Una habitación para dos noches, por favor', room).outcome).toBe('exact')
    expect(checkSituation('una habitacion para dos noches por favor', room).outcome).toBe('accent')
  })

  it('autre tournure avec tous les mots-clés : incertaine', () => {
    expect(checkSituation('Quiero un cuarto dos noches', room)).toEqual({ outcome: 'uncertain', expected: room.modelEs, missing: [] })
  })

  it('mot-clé absent ou réponse vide : fausse', () => {
    expect(checkSituation('Quiero una habitación', room)).toMatchObject({ outcome: 'wrong', missing: ['dos noches'] })
    expect(checkSituation('  ', room).outcome).toBe('wrong')
  })
})

describe('checkSentence', () => {
  const sentence = { es: 'Tengo una reserva.', accept: ['Tengo una reservación.'] }

  it('juste si elle correspond à une réponse acceptée', () => {
    expect(checkSentence('tengo una reserva', sentence).outcome).toBe('exact')
    expect(checkSentence('Tengo una reservación', sentence).outcome).toBe('exact')
  })

  it('autre tournure qui reprend la moitié des mots : incertaine ; sinon fausse', () => {
    expect(checkSentence('Yo tengo la reserva', sentence).outcome).toBe('uncertain')
    expect(checkSentence('Hola buenos días', sentence).outcome).toBe('wrong')
    expect(checkSentence('', sentence).outcome).toBe('wrong')
  })
})

describe('bestSpoken', () => {
  it('préfère une transcription juste, puis incertaine, à une fausse', () => {
    const check = (text: string) => checkSituation(text, room)
    expect(bestSpoken(['una sola', 'un cuarto dos noches'], check)).toMatchObject({ outcome: 'uncertain', heard: 'un cuarto dos noches' })
    expect(bestSpoken(['un cuarto 2 noches', 'una habitación para 2 noches por favor'], check)).toMatchObject({ outcome: 'exact' })
  })
})
