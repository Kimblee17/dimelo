import { describe, expect, it } from 'vitest'
import { orderNewItems, type FreshItem } from './fresh'
import type { Tense } from '../content/types'

const word = (id: string, stageId: string): FreshItem & { id: string } => ({ id, stageId })
const conj = (id: string, stageId: string, tense: Tense): FreshItem & { id: string } => ({ id, stageId, verb: { tense } })
const ids = (items: { id: string }[]) => items.map((item) => item.id)

describe('session — ordre des nouveautés', () => {
  it('une place sur trois va aux conjugaisons des étapes passées, une au carnet, une à l’étape en cours', () => {
    const journey = [
      conj('ser:imp', 'madrid', 'imperfecto'),
      conj('tener:imp', 'madrid', 'imperfecto'),
      word('o1', 'oviedo'),
      word('o2', 'oviedo'),
      word('o3', 'oviedo'),
    ]
    const carnet = [word('X', 'carnet'), word('Y', 'carnet'), word('Z', 'carnet')]
    expect(ids(orderNewItems(journey, carnet, 'oviedo'))).toEqual(['o1', 'ser:imp', 'X', 'o2', 'tener:imp', 'Y', 'o3', 'Z'])
  })

  it('les conjugaisons de l’étape en cours restent avec elle ; celles des étapes passées vont par temps, dans l’ordre du voyage', () => {
    const journey = [
      conj('ser:fut', 'madrid', 'futuro'),
      conj('ser:imp', 'madrid', 'imperfecto'),
      conj('ir:imp', 'toledo', 'imperfecto'),
      word('p1', 'pamplona'),
      conj('pagar:fut', 'pamplona', 'futuro'),
    ]
    expect(ids(orderNewItems(journey, [], 'pamplona'))).toEqual(['p1', 'ser:imp', 'pagar:fut', 'ir:imp', 'ser:fut'])
  })

  it('sans conjugaison en attente, l’ordre reste celui d’avant : étape en cours, autres étapes, carnet une fois sur trois', () => {
    const journey = [word('m1', 'madrid'), word('o1', 'oviedo'), word('o2', 'oviedo')]
    expect(ids(orderNewItems(journey, [word('X', 'carnet')], 'oviedo'))).toEqual(['o1', 'o2', 'X', 'm1'])
  })

  it('l’étape en cours épuisée, les conjugaisons en attente prennent le relais', () => {
    const journey = [conj('a', 'madrid', 'imperfecto'), conj('b', 'madrid', 'imperfecto'), word('o1', 'oviedo')]
    expect(ids(orderNewItems(journey, [], 'oviedo'))).toEqual(['o1', 'a', 'b'])
  })
})
