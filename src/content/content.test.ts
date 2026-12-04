import { describe, expect, it } from 'vitest'
import { validateItem, validateItems, validateScene, validateScenes, validateStages, validateVerb } from './validate'
import { checkAnswer } from '../checker/check'
import { checkSituation, missingKeywords } from '../checker/production'
import { buildContent, loadContent } from './index'
import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import toledoJson from './items/toledo.json'
import scenesJson from './scenes.json'
import verbsJson from './verbs.json'
import { THEME_LABELS } from './themes'
import { normalizeEs } from './normalize'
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
    const { errors } = buildContent(stagesJson as Stage[], [...madridJson, ...toledoJson], [...verbsJson], [...scenesJson])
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
      imperfecto: ['vivía', 'vivías', 'vivía', 'vivíamos', 'vivíais', 'vivían'],
      futuro: ['viviré', 'vivirás', 'vivirá', 'viviremos', 'viviréis', 'vivirán'],
      condicional: ['viviría', 'vivirías', 'viviría', 'viviríamos', 'viviríais', 'vivirían'],
      subjuntivo: ['viva', 'vivas', 'viva', 'vivamos', 'viváis', 'vivan'],
    },
  }

  it('accepte un verbe complet, refuse un temps incomplet', () => {
    expect(validateVerb(verb)).toBeNull()
    expect(validateVerb({ ...verb, forms: { ...verb.forms, perfecto: ['he vivido'] } })).toMatch(/6 formes au perfecto/)
    expect(validateVerb({ ...verb, irregular: 'non' })).toMatch(/irregular/)
    expect(validateVerb({ ...verb, forms: { ...verb.forms, subjuntivo: undefined } })).toMatch(/6 formes au subjuntivo/)
    expect(validateVerb({ ...verb, level: 'B1' })).toBeNull()
    expect(validateVerb({ ...verb, level: 'B2' })).toMatch(/level/)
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

  it('phrases de 10 mots au plus à partir de l’étape 5, 14 en saison 2 (spec § 5.7, saison 2 § 1)', () => {
    for (const stage of content.stages.filter((s) => s.order > 4)) {
      const max = stage.season === 2 ? 14 : 10
      for (const item of content.items.filter((i) => i.stageId === stage.id)) {
        for (const sentence of item.sentences ?? []) {
          expect(sentence.es.split(/\s+/).length, `${item.id} : ${sentence.es}`).toBeLessThanOrEqual(max)
        }
      }
    }
  })

  it('les étapes 6 à 10 sont surtout A2 (spec § 5.7)', () => {
    for (const stageId of ['santiago', 'salamanca', 'sevilla', 'granada', 'malaga']) {
      const items = content.items.filter((i) => i.stageId === stageId && i.kind !== 'verb')
      expect(items.filter((i) => i.level === 'A2').length * 2, stageId).toBeGreaterThanOrEqual(items.length - 1)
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

describe('validateScene', () => {
  const scene = {
    id: 'test:scene',
    stageId: 'madrid',
    title: 'Prueba',
    setting: 'Une scène de test.',
    lines: [
      { npcEs: 'Hola.', instructionFr: 'Salue.', keywords: [['hola']], modelEs: 'Hola.' },
      { npcEs: '¿Qué tal?', instructionFr: 'Dis que ça va.', keywords: [['bien']], modelEs: 'Muy bien.' },
    ],
  }

  it('accepte une scène complète ; refuse une réplique sans mots-clés, une scène d’une réplique, deux scènes pour une étape', () => {
    expect(validateScene(scene)).toBeNull()
    expect(validateScene({ ...scene, lines: [scene.lines[0], { ...scene.lines[1], keywords: [] }] })).toMatch(/mots-clés/)
    expect(validateScene({ ...scene, lines: [scene.lines[0]] })).toMatch(/au moins 2 répliques/)
    expect(validateScenes([scene, { ...scene, id: 'test:autre' }]).errors[0]).toMatch(/deuxième scène/)
  })
})

describe('contenu livré — thèmes (M5b)', () => {
  it('chaque thème d’un mot ou d’une expression a un nom affiché', () => {
    const tags = new Set(loadContent().items.filter((i) => i.kind !== 'verb').flatMap((i) => i.tags))
    for (const tag of tags) expect(THEME_LABELS[tag], tag).toBeDefined()
  })
})

describe('contenu livré — voyage (M5a)', () => {
  const content = loadContent()

  it('20 étapes dans l’ordre du voyage, chacune avec sa grammaire : 10 en saison 1, 10 en saison 2', () => {
    expect(content.stages.map((s) => s.id)).toEqual([
      'madrid', 'toledo', 'valencia', 'barcelona', 'bilbao', 'santiago', 'salamanca', 'sevilla', 'granada', 'malaga',
      'zaragoza', 'cordoba', 'oviedo', 'cadiz', 'valladolid', 'pamplona', 'donostia', 'palma', 'santander', 'tenerife',
    ])
    expect(content.stages.every((s) => s.grammar.length > 0)).toBe(true)
    expect(content.stages.map((s) => s.season)).toEqual([...Array(10).fill(1), ...Array(10).fill(2)])
  })

  it('validateStages : ordres sans trou, saison qui ne redescend pas', () => {
    const s = (id: string, order: number, season: 1 | 2): Stage => ({ id, order, city: id, title: id, theme: '', grammar: '', season, coords: [-3.7, 40.4] })
    expect(validateStages([s('a', 1, 1), s('b', 2, 2)])).toEqual([])
    expect(validateStages([s('a', 1, 1), s('b', 3, 1)])).toEqual(['b : ordre 3, attendu 2'])
    expect(validateStages([s('a', 1, 2), s('b', 2, 1)])).toEqual(['b : saison 1 après la saison 2'])
    expect(validateStages([{ ...s('a', 1, 1), season: 3 as 1 }])).toEqual(['a : saison invalide'])
    expect(validateStages([{ ...s('a', 1, 1), coords: [2.35, 48.85] }])).toEqual(['a : coordonnées absentes ou hors d’Espagne'])
    expect(validateStages([{ ...s('a', 1, 1), coords: undefined as unknown as [number, number] }])).toEqual([
      'a : coordonnées absentes ou hors d’Espagne',
    ])
  })

  it('Tolède : au moins 40 items avec phrase à trous et phrase, 6 verbes', () => {
    const toledo = content.items.filter((i) => i.stageId === 'toledo' && i.kind !== 'verb')
    expect(toledo.length).toBeGreaterThanOrEqual(40)
    expect(toledo.every((i) => i.cloze?.length && i.sentences?.length)).toBe(true)
    expect([...content.verbsById.values()].filter((v) => v.stageId === 'toledo')).toHaveLength(6)
  })

  it('chaque étape qui a du contenu a sa scène ; 4 répliques jusqu’à l’étape 4 ; chaque modèle contient ses mots-clés', () => {
    for (const stage of content.stages.filter((s) => content.items.some((i) => i.stageId === s.id))) {
      const scene = content.scenesByStage.get(stage.id)
      expect(scene, stage.id).toBeDefined()
      if (stage.order <= 4) expect(scene!.lines, stage.id).toHaveLength(4)
      else if (stage.order <= 7) expect(scene!.lines, stage.id).toHaveLength(5)
      else expect(scene!.lines, stage.id).toHaveLength(6)
      for (const line of scene!.lines) expect(missingKeywords(line.modelEs, line.keywords), `${scene!.id} : ${line.modelEs}`).toEqual([])
    }
  })

  it('étapes 3 à 10 : au moins 40 items avec phrase à trous et phrase, 6 verbes chacune', () => {
    for (const stageId of ['valencia', 'barcelona', 'bilbao', 'santiago', 'salamanca', 'sevilla', 'granada', 'malaga']) {
      const items = content.items.filter((i) => i.stageId === stageId && i.kind !== 'verb')
      expect(items.length, stageId).toBeGreaterThanOrEqual(40)
      expect(items.every((i) => i.cloze?.length && i.sentences?.length), stageId).toBe(true)
      expect([...content.verbsById.values()].filter((v) => v.stageId === stageId), stageId).toHaveLength(6)
    }
  })

  it('saison 2 : aucun mot ne double un autre mot ou expression du socle (verbes à part)', () => {
    const words = content.items.filter((i) => i.kind !== 'verb' && i.source === 'core')
    const seen = new Map<string, string>()
    for (const item of words) {
      const key = normalizeEs(item.es)
      const season = content.stages.find((s) => s.id === item.stageId)?.season
      if (season === 2) expect(seen.get(key), `${item.id} double ${seen.get(key)}`).toBeUndefined()
      seen.set(key, item.id)
    }
  })

  it('saison 2 : 2 verbes B1 par étape, dont un pronominal et une locution conjugués avec leur suite', () => {
    expect(content.verbsById.get('caerse')!.forms.indefinido[2]).toBe('se cayó')
    expect(content.verbsById.get('echar-de-menos')!.forms.subjuntivo[0]).toBe('eche de menos')
    expect(content.verbsById.get('conseguir')!.forms.subjuntivo[3]).toBe('consigamos')
    expect(content.verbsById.get('enviar')!.forms.subjuntivo[3]).toBe('enviemos')
    expect(content.verbsById.has('soler')).toBe(false)
  })

  it('saison 2 : chaque étape qui a du contenu a 40 items B1 avec phrase à trous et phrase, 30 situations, 2 verbes, une mission', () => {
    const stages = content.stages.filter((s) => s.season === 2 && content.items.some((i) => i.stageId === s.id))
    expect(stages).toHaveLength(10)
    for (const stage of stages) {
      const items = content.items.filter((i) => i.stageId === stage.id && i.kind !== 'verb')
      expect(items.length, stage.id).toBeGreaterThanOrEqual(40)
      expect(items.every((i) => i.level === 'B1' && i.cloze?.length && i.sentences?.length), stage.id).toBe(true)
      expect(items.filter((i) => i.situations?.length).length, stage.id).toBeGreaterThanOrEqual(30)
      expect([...content.verbsById.values()].filter((v) => v.stageId === stage.id), stage.id).toHaveLength(2)
      expect(content.missionsByStage.has(stage.id), stage.id).toBe(true)
    }
  })

  it('Valencia et Barcelona : les réponses naturelles relevées à la relecture passent', () => {
    expect(checkSituation('No, a la playa.', content.scenesByStage.get('barcelona')!.lines[1]).outcome).not.toBe('wrong')
    expect(checkSituation('Gracias, ¡hasta pronto!', content.scenesByStage.get('barcelona')!.lines[3]).outcome).not.toBe('wrong')
    const rico = content.itemsById.get('valencia:esta-muy-rico')!
    expect(checkSituation('¡Está riquísima!', rico.situations![0]).outcome).not.toBe('wrong')
    const llego = content.itemsById.get('barcelona:como-llego-al-centro')!
    expect(checkSituation('¿Cómo se va a la playa?', llego.situations![0]).outcome).not.toBe('wrong')
    const fruta = content.itemsById.get('valencia:la-fruta')!
    expect(checkAnswer('las frutas', { answers: [fruta.es, ...fruta.accept], gender: fruta.gender }).correct).toBe(true)
  })

  it('Bilbao et Santiago : les réponses naturelles relevées à la relecture passent, « Me queda bien » seul ne suffit pas', () => {
    const shop = content.scenesByStage.get('bilbao')!.lines[4]
    expect(checkSituation('Me queda bien.', shop).outcome).toBe('wrong')
    expect(checkSituation('Me queda bien, me la llevo.', shop).outcome).not.toBe('wrong')
    const take = content.itemsById.get('bilbao:me-lo-llevo')!
    expect(checkSituation('Vale, me lo quedo.', take.situations![0]).outcome).not.toBe('wrong')
    const tryOn = content.itemsById.get('bilbao:puedo-probarmelo')!
    expect(checkSituation('Sí, ¿puedo probarlo?', tryOn.situations![0]).outcome).not.toBe('wrong')
    const weekend = content.itemsById.get('santiago:el-fin-de-semana')!
    expect(checkSituation('Este finde.', weekend.situations![0]).outcome).not.toBe('wrong')
    const one = content.itemsById.get('santiago:es-la-una')!
    expect(checkSituation('Es la 1.', one.situations![0]).outcome).not.toBe('wrong')
  })

  it('Zaragoza et Córdoba : « El otro es mejor » ne suffit pas, « hablarles » compte pour « hablar »', () => {
    const better = content.itemsById.get('zaragoza:mejor-que')!.situations![0]
    expect(checkSituation('El otro es mejor.', better).outcome).toBe('wrong')
    expect(checkSituation('El de Delicias es mucho mejor que el otro.', better).outcome).not.toBe('wrong')
    const complain = content.itemsById.get('cordoba:quejarse')!.situations![0]
    expect(checkSituation('No, prefiero hablarles antes a los vecinos.', complain).outcome).not.toBe('wrong')
  })

  it('enviar et reunirse sont irréguliers (accent du yo : envío, me reúno)', () => {
    expect(content.verbsById.get('enviar')!.irregular).toBe(true)
    expect(content.verbsById.get('reunirse')!.irregular).toBe(true)
  })

  it('Salamanca : participes irréguliers au passé composé, réponses naturelles de la scène', () => {
    expect(content.verbsById.get('escribir')!.forms.perfecto[0]).toBe('he escrito')
    expect(content.verbsById.get('ver')!.forms.perfecto[1]).toBe('has visto')
    const scene = content.scenesByStage.get('salamanca')!
    expect(checkSituation('Estudio en la universidad.', scene.lines[0]).outcome).not.toBe('wrong')
    expect(checkSituation('Sí, he trabajado en un restaurante dos años.', scene.lines[2]).outcome).not.toBe('wrong')
    expect(checkSituation('Sí, en un restaurante.', scene.lines[2]).outcome).toBe('wrong')
    expect(checkSituation('Aún no.', scene.lines[3]).outcome).not.toBe('wrong')
    const done = content.itemsById.get('salamanca:he-terminado')!
    expect(checkSituation('Sí, ya he acabado.', done.situations![0]).outcome).not.toBe('wrong')
    const job = content.itemsById.get('salamanca:a-que-te-dedicas')!
    expect(checkSituation('¿En qué trabajas?', job.situations![0]).outcome).not.toBe('wrong')
  })

  it('Sevilla : démonstratifs distincts, prix en chiffres, réponses naturelles de la scène', () => {
    const este = content.itemsById.get('sevilla:este')!
    expect(checkAnswer('esta', { answers: [este.es, ...este.accept] }).correct).toBe(false)
    const scene = content.scenesByStage.get('sevilla')!
    expect(checkSituation('Ponme un kilo.', scene.lines[1]).outcome).not.toBe('wrong')
    expect(checkSituation('Sí, estas manzanas.', scene.lines[2]).outcome).toBe('wrong')
    expect(checkSituation('Media docena.', scene.lines[3]).outcome).not.toBe('wrong')
    expect(checkSituation('Eso es todo. ¿Cuánto es?', scene.lines[4]).outcome).not.toBe('wrong')
    expect(checkSituation('Aquí tienes 10 euros.', scene.lines[5]).outcome).not.toBe('wrong')
    const forty = content.itemsById.get('sevilla:cuarenta')!
    expect(checkSituation('40 años.', forty.situations![0]).outcome).not.toBe('wrong')
  })

  it('Granada : gustar et futur proche, réponses naturelles de la scène', () => {
    const scene = content.scenesByStage.get('granada')!
    expect(checkSituation('No voy a hacer nada.', scene.lines[0]).outcome).not.toBe('wrong')
    expect(checkSituation('¡Sí, me encanta!', scene.lines[1]).outcome).not.toBe('wrong')
    expect(checkSituation('A las 8 y media.', scene.lines[3]).outcome).not.toBe('wrong')
    expect(checkSituation('Vale, hasta luego.', scene.lines[5]).outcome).toBe('wrong')
    const also = content.itemsById.get('granada:a-mi-tambien')!
    expect(checkSituation('Yo también.', also.situations![0]).outcome).not.toBe('wrong')
    const meet = content.itemsById.get('granada:quedamos')!
    expect(checkSituation('¿Nos vemos el jueves?', meet.situations![0]).outcome).not.toBe('wrong')
  })

  it('Málaga : indefinido irrégulier, réponses naturelles de la scène', () => {
    expect(content.verbsById.get('ir')!.forms.indefinido[0]).toBe('fui')
    expect(content.verbsById.get('romper')!.forms.perfecto[0]).toBe('he roto')
    const scene = content.scenesByStage.get('malaga')!
    expect(checkSituation('¡Genial!', scene.lines[0]).outcome).not.toBe('wrong')
    expect(checkSituation('He perdido el móvil.', scene.lines[4]).outcome).not.toBe('wrong')
    expect(checkSituation('No importa, gracias.', scene.lines[5]).outcome).not.toBe('wrong')
    expect(checkSituation('Fui a Granada.', scene.lines[1]).outcome).toBe('wrong')
    const ill = content.itemsById.get('malaga:estoy-enfermo')!
    expect(checkSituation('Porque estoy enferma.', ill.situations![0]).outcome).not.toBe('wrong')
  })

  it('Tolède : « En París. » suffit pour les parents, « soy soltero » est accepté', () => {
    const sceneLine = content.scenesByStage.get('toledo')!.lines[3]
    expect(checkSituation('En París.', sceneLine).outcome).not.toBe('wrong')
    const parents = content.itemsById.get('toledo:los-padres')!
    expect(checkSituation('En París.', parents.situations![0]).outcome).not.toBe('wrong')
    const single = content.itemsById.get('toledo:estoy-soltero')!
    expect(checkAnswer('soy soltero', { answers: [single.es, ...single.accept] }).correct).toBe(true)
  })
})
