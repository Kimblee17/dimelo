import { describe, expect, it } from 'vitest'
import { buildContent, loadContent } from '.'
import scenesJson from './scenes.json'
import stagesJson from './stages.json'
import type { Stage } from './types'
import verbsJson from './verbs.json'
import { normalizeEs } from './normalize'
import { CARNET_ID, clozeFrom, exampleOf, makeUserItem, mixWithCarnet, withUserItems } from './carnet'
import { maxLevelFor } from '../ladder/ladder'

describe('carnet — mots de l’utilisateur', () => {
  it('trouve le mot dans la phrase, avec ou sans article, sans tenir compte de la casse', () => {
    expect(clozeFrom('Tengo un perro negro.', 'el perro')).toEqual({ es: 'Tengo un ___ negro.', answer: 'perro' })
    expect(clozeFrom('Mañana voy.', 'mañana')).toEqual({ es: '___ voy.', answer: 'Mañana' })
    expect(clozeFrom('Me gusta el mar.', 'el mar')).toEqual({ es: 'Me gusta ___.', answer: 'el mar' })
    // Pas de correspondance au milieu d'un mot.
    expect(clozeFrom('Una marca nueva.', 'mar')).toBeUndefined()
  })

  it('construit un mot : A2 et carnet par défaut, phrase à trous si l’exemple contient le mot', () => {
    const item = makeUserItem({ es: ' el perro ', fr: 'le chien', example: 'Tengo un perro.' }, 'user:1', '2026-12-01T09:00:00Z')
    expect(item).toMatchObject({ id: 'user:1', kind: 'word', es: 'el perro', gender: 'm', level: 'A2', stageId: CARNET_ID, source: 'user', tags: [] })
    expect(item.cloze).toEqual([{ es: 'Tengo un ___.', fr: 'le chien', answer: 'perro' }])
    expect(maxLevelFor(item)).toBe(2)
    expect(exampleOf(item)).toBe('Tengo un perro.')
  })

  it('déduit le genre de l’article défini ; avec un article indéfini, accepte la forme nue', () => {
    expect(makeUserItem({ es: 'la mesa', fr: 'la table' }, 'u', 'x').gender).toBe('f')
    const item = makeUserItem({ es: 'una silla', fr: 'une chaise' }, 'u', 'x')
    expect(item.gender).toBeUndefined()
    expect(item.accept).toEqual(['silla'])
    expect(makeUserItem({ es: 'hablar', fr: 'parler' }, 'u', 'x').gender).toBeUndefined()
  })

  it('sans exemple utilisable, le mot reste au palier 1 ; thème et niveau sont repris', () => {
    const item = makeUserItem({ es: 'tener prisa', fr: 'être pressé', tag: 'expressions', level: 'A1', example: 'Hola.' }, 'user:2', 'x')
    expect(item).toMatchObject({ kind: 'phrase', level: 'A1', tags: ['expressions'] })
    expect(item.cloze).toBeUndefined()
    expect(maxLevelFor(item)).toBe(1)
  })

  it('ajoute les mots de l’utilisateur au contenu', () => {
    const base = loadContent()
    const item = makeUserItem({ es: 'el gato', fr: 'le chat' }, 'user:3', 'x')
    const content = withUserItems(base, [item])
    expect(content.items.at(-1)).toBe(item)
    expect(content.itemsById.get('user:3')).toBe(item)
    expect(withUserItems(base, [])).toBe(base)
  })
})

describe('carnet — mélange des nouveautés', () => {
  it('au plus une sur trois vient du carnet tant que le voyage en a, puis le carnet prend le relais', () => {
    expect(mixWithCarnet(['a', 'b', 'c', 'd', 'e'], ['X', 'Y'])).toEqual(['a', 'b', 'X', 'c', 'd', 'Y', 'e'])
    expect(mixWithCarnet(['a'], ['X', 'Y', 'Z'])).toEqual(['a', 'X', 'Y', 'Z'])
    expect(mixWithCarnet([], ['X'])).toEqual(['X'])
  })
})

describe('carnet — contenu importé', () => {
  const content = loadContent()
  const carnet = content.items.filter((item) => item.stageId === CARNET_ID)
  const imported = content.items.filter((item) => item.source === 'anki')

  it('tout le contenu livré se valide sans erreur', () => {
    const files = import.meta.glob<{ default: unknown[] }>('./items/*.json', { eager: true })
    const { errors } = buildContent(stagesJson as Stage[], Object.values(files).flatMap((file) => file.default), [...verbsJson], [...scenesJson])
    expect(errors).toEqual([])
  })

  it('le carnet compte au moins 800 mots importés, et chaque étape au plus 10', () => {
    expect(carnet.filter((item) => item.source === 'anki').length).toBeGreaterThanOrEqual(800)
    for (const stage of content.stages) {
      expect(imported.filter((item) => item.stageId === stage.id).length, stage.id).toBeLessThanOrEqual(10)
    }
  })

  it('les mots importés ont un id anki: et au moins une phrase à trous', () => {
    for (const item of imported) {
      expect(item.id.startsWith('anki:'), item.id).toBe(true)
      expect(item.cloze?.length ?? 0, item.id).toBeGreaterThan(0)
    }
  })

  it('les mots importés dans une étape ont aussi une phrase complète', () => {
    for (const item of imported.filter((i) => i.stageId !== CARNET_ID)) expect(item.sentences?.length ?? 0, item.id).toBeGreaterThan(0)
  })

  it('aucun mot importé ne double un mot du socle', () => {
    // Un verbe de la saison 2 (B1) peut partager son infinitif avec un mot importé : la carte de
    // vocabulaire garde sa progression, les cartes de conjugaison s'y ajoutent (saison 2 § 2).
    const core = new Set(
      content.items.filter((i) => i.source === 'core' && !(i.kind === 'verb' && i.level === 'B1')).map((i) => normalizeEs(i.es)),
    )
    for (const item of imported) expect(core.has(normalizeEs(item.es)), item.es).toBe(false)
    expect(new Set(imported.map((i) => normalizeEs(i.es))).size).toBe(imported.length)
  })

  it('le carnet ne contient que des mots ou expressions, après les étapes du voyage', () => {
    for (const item of carnet) expect(item.kind === 'verb').toBe(false)
    const first = content.items.findIndex((item) => item.stageId === CARNET_ID)
    if (first !== -1) expect(content.items.slice(first).every((item) => item.stageId === CARNET_ID)).toBe(true)
  })
})
