import { describe, expect, it } from 'vitest'
import { validateItem, validateItems, validateVerb } from './validate'
import { missingKeywords } from '../checker/production'
import { buildContent, loadContent } from './index'
import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import verbsJson from './verbs.json'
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
    const { errors } = buildContent(stagesJson as Stage[], [...madridJson], [...verbsJson])
    expect(errors).toEqual([])
  })

  it("contient au moins 40 items pour l'étape Madrid, tous avec une phrase à trous", () => {
    const content = loadContent()
    const madrid = content.items.filter((i) => i.stageId === 'madrid' && i.kind !== 'verb')
    expect(madrid.length).toBeGreaterThanOrEqual(40)
    expect(madrid.every((i) => (i.cloze?.length ?? 0) > 0)).toBe(true)
    expect(content.itemsById.get('madrid:el-billete')?.fr).toBe('le billet')
  })

  it('signale les items rattachés à une étape inconnue', () => {
    const { errors } = buildContent(stagesJson as Stage[], [{ ...valid, stageId: 'atlantide' }])
    expect(errors[0]).toMatch(/étape inconnue/)
  })
})

describe('validateItem — phrases et situations', () => {
  const sentences = [{ fr: 'Tu as le billet ?', es: '¿Tienes el billete?', accept: [] }]
  const situations = [{ promptEs: '¿Qué desea?', promptFr: 'Demande ton billet.', keywords: [['billete']], modelEs: 'Mi billete, por favor.' }]

  it('accepte des phrases et situations complètes', () => {
    expect(validateItem({ ...valid, sentences, situations })).toBeNull()
  })

  it('refuse une phrase sans accept, une situation sans mots-clés ou avec un groupe vide', () => {
    expect(validateItem({ ...valid, sentences: [{ fr: 'x', es: 'y' }] })).toMatch(/sentences.accept/)
    expect(validateItem({ ...valid, situations: [{ ...situations[0], keywords: [] }] })).toMatch(/mots-clés/)
    expect(validateItem({ ...valid, situations: [{ ...situations[0], keywords: [[]] }] })).toMatch(/mots-clés/)
    expect(validateItem({ ...valid, situations: [{ ...situations[0], modelEs: '' }] })).toMatch(/situation incomplète/)
  })

  it('refuse une liste cloze.accept qui n’est pas une liste', () => {
    const cloze = [{ es: '¿Tienes el ___?', fr: 'Tu as le billet ?', answer: 'billete', accept: 'billete' }]
    expect(validateItem({ ...valid, cloze })).toMatch(/cloze.accept/)
  })
})

describe('validateVerb', () => {
  const verb = {
    id: 'vivir',
    infinitive: 'vivir',
    fr: 'habiter',
    irregular: false,
    level: 'A1',
    stageId: 'madrid',
    tags: ['verbes'],
    forms: {
      presente: ['vivo', 'vives', 'vive', 'vivimos', 'vivís', 'viven'],
      perfecto: ['he vivido', 'has vivido', 'ha vivido', 'hemos vivido', 'habéis vivido', 'han vivido'],
      indefinido: ['viví', 'viviste', 'vivió', 'vivimos', 'vivisteis', 'vivieron'],
    },
  }

  it('accepte un verbe complet, refuse un temps incomplet', () => {
    expect(validateVerb(verb)).toBeNull()
    expect(validateVerb({ ...verb, forms: { ...verb.forms, perfecto: ['he vivido'] } })).toMatch(/6 formes au perfecto/)
    expect(validateVerb({ ...verb, irregular: 'non' })).toMatch(/irregular/)
  })
})

describe('contenu livré — M4', () => {
  const content = loadContent()

  it('les verbes de Madrid donnent un item de conjugaison par temps, intercalés dans l’étape', () => {
    expect(content.verbsById.size).toBeGreaterThanOrEqual(6)
    expect(content.itemsById.get('verb:ser:presente')).toMatchObject({ kind: 'verb', es: 'ser', verb: { verbId: 'ser', tense: 'presente' } })
    const ids = content.items.map((i) => i.id)
    expect(ids.indexOf('verb:ser:presente')).toBe(5)
    expect(ids.indexOf('verb:ser:presente')).toBeLessThan(ids.indexOf('verb:ser:perfecto'))
  })

  it('chaque situation contient ses propres mots-clés dans son modèle', () => {
    for (const item of content.items) {
      for (const situation of item.situations ?? []) {
        expect(missingKeywords(situation.modelEs, situation.keywords), `${item.id} : ${situation.modelEs}`).toEqual([])
      }
    }
  })

  it('phrases de 6 mots au plus dans les étapes 1 à 4 (spec § 5.7)', () => {
    const early = new Set(content.stages.filter((s) => s.order <= 4).map((s) => s.id))
    for (const item of content.items.filter((i) => early.has(i.stageId))) {
      for (const sentence of item.sentences ?? []) {
        expect(sentence.es.split(/\s+/).length, `${item.id} : ${sentence.es}`).toBeLessThanOrEqual(6)
      }
    }
  })

  it('au moins 40 items de Madrid ont une phrase et 30 une situation', () => {
    const madrid = content.items.filter((i) => i.stageId === 'madrid' && i.kind !== 'verb')
    expect(madrid.filter((i) => i.sentences?.length).length).toBeGreaterThanOrEqual(40)
    expect(madrid.filter((i) => i.situations?.length).length).toBeGreaterThanOrEqual(30)
  })
})
