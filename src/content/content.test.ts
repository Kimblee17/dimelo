import { describe, expect, it } from 'vitest'
import { validateItem, validateItems } from './validate'
import { buildContent, loadContent } from './index'
import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import type { Stage } from './types'

const valid = {
  id: 'madrid:el-billete',
  kind: 'word',
  es: 'el billete',
  fr: 'le billet',
  gender: 'm',
  accept: [],
  level: 'A1',
  stageId: 'madrid',
  tags: ['aeroport'],
  source: 'core',
  cloze: [{ es: '¿Tienes el ___?', fr: 'Tu as le billet ?', answer: 'billete' }],
}

describe('validateItem', () => {
  it('accepte un item complet', () => {
    expect(validateItem(valid)).toBeNull()
  })

  it('refuse un item sans traduction', () => {
    expect(validateItem({ ...valid, fr: '' })).toMatch(/es ou fr manquant/)
  })

  it('refuse un article qui ne correspond pas au genre', () => {
    expect(validateItem({ ...valid, gender: 'f' })).toMatch(/article/)
  })

  it('refuse une phrase à trous sans "___"', () => {
    const cloze = [{ es: '¿Tienes el billete?', fr: 'Tu as le billet ?', answer: 'billete' }]
    expect(validateItem({ ...valid, cloze })).toMatch(/___/)
  })
})

describe('validateItems', () => {
  it('écarte les doublons et les items invalides', () => {
    const { items, errors } = validateItems([valid, valid, { ...valid, id: 'x', level: 'C2' }])
    expect(items).toHaveLength(1)
    expect(errors).toHaveLength(2)
  })
})

describe('contenu livré', () => {
  it('ne contient aucune erreur', () => {
    const { errors } = buildContent(stagesJson as Stage[], [...madridJson])
    expect(errors).toEqual([])
  })

  it("contient au moins 40 items pour l'étape Madrid, tous avec une phrase à trous", () => {
    const content = loadContent()
    const madrid = content.items.filter((i) => i.stageId === 'madrid')
    expect(madrid.length).toBeGreaterThanOrEqual(40)
    expect(madrid.every((i) => (i.cloze?.length ?? 0) > 0)).toBe(true)
    expect(content.itemsById.get('madrid:el-billete')?.fr).toBe('le billet')
  })

  it('signale les items rattachés à une étape inconnue', () => {
    const { errors } = buildContent(stagesJson as Stage[], [{ ...valid, stageId: 'atlantide' }])
    expect(errors[0]).toMatch(/étape inconnue/)
  })
})
