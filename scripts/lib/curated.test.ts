import { describe, expect, it } from 'vitest'
import { appendToJsonArray, journeyRules, mergeCurated, PER_STAGE, type CuratedWord } from './curated.ts'

const word = (guid: string, es: string, stage: string | null = null, extra: Partial<CuratedWord> = {}): CuratedWord => ({
  guid,
  es,
  fr: `fr ${es}`,
  accept: [],
  level: 'A1',
  tags: ['notions'],
  stage,
  cloze: [{ es: `Es ___.`, fr: 'C’est.', answer: es }],
  sentences: [{ fr: 'C’est ça.', es: `Es ${es}.`, accept: [] }],
  ...extra,
})

describe('fusion des lots curés', () => {
  const ranks = (n: number) => new Map(Array.from({ length: n }, (_, i) => [`g${i}`, i + 1]))

  it('crée des items anki: ; au plus PER_STAGE par étape, par fréquence, le reste dans le carnet', () => {
    const words = Array.from({ length: PER_STAGE + 2 }, (_, i) => word(`g${i}`, `palabra${i}`, 'madrid')).reverse()
    const result = mergeCurated(words, ranks(20), new Set(['madrid']), new Set())
    expect(result.errors).toEqual([])
    expect(result.byStage.get('madrid')!.map((i) => i.id)).toEqual(Array.from({ length: PER_STAGE }, (_, i) => `anki:g${i}`))
    expect(result.carnet.map((i) => i.stageId)).toEqual(['carnet', 'carnet'])
    expect(result.carnet[0]).toMatchObject({ source: 'anki', kind: 'word', level: 'A1' })
  })

  it('compte dans le quota les mots déjà importés dans l’étape', () => {
    const words = [word('g0', 'uno', 'madrid'), word('g1', 'dos', 'madrid')]
    const result = mergeCurated(words, ranks(2), new Set(['madrid']), new Set(), new Map([['madrid', PER_STAGE - 1]]))
    expect(result.byStage.get('madrid')!.map((i) => i.es)).toEqual(['uno'])
    expect(result.carnet.map((i) => i.es)).toEqual(['dos'])
  })

  it('règles du voyage : phrases courtes au début, A2 à partir de l’étape 6, sinon le carnet', () => {
    const rules = journeyRules(new Map([['madrid', 1], ['santiago', 6]]))
    const words = [
      word('g0', 'uno', 'madrid', { sentences: [{ fr: 'x', es: 'Uno dos tres cuatro cinco seis siete.', accept: [] }] }),
      word('g1', 'dos', 'santiago'),
      word('g2', 'tres', 'santiago', { level: 'A2' }),
    ]
    const result = mergeCurated(words, ranks(3), new Set(['madrid', 'santiago']), new Set(), new Map(), rules)
    expect(result.carnet.map((i) => i.es)).toEqual(['uno', 'dos'])
    expect(result.byStage.get('santiago')!.map((i) => i.es)).toEqual(['tres'])
  })

  it('écarte les mots marqués, les doublons et les mots incomplets, avec un message', () => {
    const result = mergeCurated(
      [
        word('g0', 'el perro', null, { gender: 'm' }),
        word('g1', 'perro'),
        word('g2', 'gato', null, { skip: true }),
        word('g3', 'la mesa', null, { gender: 'm' }),
        word('g4', 'silla', null, { cloze: [] }),
        word('g5', 'adiós', 'atlantide'),
        word('g6', 'hola'),
        word('zz', 'x'),
      ],
      ranks(10),
      new Set(['madrid']),
      new Set(['hola']),
    )
    expect(result.carnet.map((i) => i.es)).toEqual(['el perro', 'adiós'])
    expect(result.skipped).toBe(1)
    expect(result.errors).toEqual([
      'g1 : « perro » existe déjà',
      'anki:g3 : article et genre ne correspondent pas',
      'anki:g4 : phrase à trous manquante',
      'g5 : étape inconnue « atlantide », mot placé dans le carnet',
      'g6 : « hola » existe déjà',
      'zz : candidat inconnu',
    ])
  })

  it('ajoute des items en fin de tableau JSON, vide ou non', () => {
    const [item] = mergeCurated([word('g0', 'sol')], ranks(1), new Set(), new Set()).carnet
    expect(JSON.parse(appendToJsonArray('[]\n', [item]))).toEqual([item])
    expect(JSON.parse(appendToJsonArray('[\n  {"id":"a"}\n]\n', [item]))).toEqual([{ id: 'a' }, item])
  })
})
