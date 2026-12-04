import { describe, expect, it } from 'vitest'
import verbs from '../../src/content/verbs.json'
import { B1_TENSE_LIST, b1Forms } from './tenses'

describe('b1Forms', () => {
  it('verbe régulier en -ar, -er, -ir', () => {
    expect(b1Forms('hablar', 'hablo')).toEqual({
      imperfecto: ['hablaba', 'hablabas', 'hablaba', 'hablábamos', 'hablabais', 'hablaban'],
      futuro: ['hablaré', 'hablarás', 'hablará', 'hablaremos', 'hablaréis', 'hablarán'],
      condicional: ['hablaría', 'hablarías', 'hablaría', 'hablaríamos', 'hablaríais', 'hablarían'],
      subjuntivo: ['hable', 'hables', 'hable', 'hablemos', 'habléis', 'hablen'],
    })
    expect(b1Forms('comer', 'como').subjuntivo).toEqual(['coma', 'comas', 'coma', 'comamos', 'comáis', 'coman'])
    expect(b1Forms('vivir', 'vivo').imperfecto).toEqual(['vivía', 'vivías', 'vivía', 'vivíamos', 'vivíais', 'vivían'])
  })

  it('irréguliers : imparfait (ser, ir, ver), futur (tener, decir), subjonctif (ser, ir, dar)', () => {
    expect(b1Forms('ser', 'soy').imperfecto[3]).toBe('éramos')
    expect(b1Forms('ir', 'voy').imperfecto[0]).toBe('iba')
    expect(b1Forms('ver', 'veo').imperfecto[0]).toBe('veía')
    expect(b1Forms('tener', 'tengo').futuro[0]).toBe('tendré')
    expect(b1Forms('decir', 'digo').condicional[0]).toBe('diría')
    expect(b1Forms('ir', 'voy').subjuntivo[0]).toBe('vaya')
    expect(b1Forms('dar', 'doy').subjuntivo).toEqual(['dé', 'des', 'dé', 'demos', 'deis', 'den'])
  })

  it('subjonctif : radical du yo (hagamos, conozcamos), diphtongue (queramos), e → i (pidamos)', () => {
    expect(b1Forms('hacer', 'hago').subjuntivo).toEqual(['haga', 'hagas', 'haga', 'hagamos', 'hagáis', 'hagan'])
    expect(b1Forms('conocer', 'conozco').subjuntivo[3]).toBe('conozcamos')
    expect(b1Forms('querer', 'quiero').subjuntivo).toEqual(['quiera', 'quieras', 'quiera', 'queramos', 'queráis', 'quieran'])
    expect(b1Forms('pedir', 'pido').subjuntivo[3]).toBe('pidamos')
    expect(b1Forms('preferir', 'prefiero').subjuntivo[4]).toBe('prefiráis')
  })

  it('orthographe devant e : busque, pague, cruce, juegue / juguemos', () => {
    expect(b1Forms('buscar', 'busco').subjuntivo[0]).toBe('busque')
    expect(b1Forms('pagar', 'pago').subjuntivo[0]).toBe('pague')
    expect(b1Forms('cruzar', 'cruzo').subjuntivo[0]).toBe('cruce')
    expect(b1Forms('jugar', 'juego').subjuntivo.slice(0, 4)).toEqual(['juegue', 'juegues', 'juegue', 'juguemos'])
  })

  it('verbe pronominal : pronom devant chaque forme', () => {
    expect(b1Forms('levantarse', 'me levanto').imperfecto[0]).toBe('me levantaba')
    expect(b1Forms('vestirse', 'me visto').subjuntivo[3]).toBe('nos vistamos')
    expect(b1Forms('acostarse', 'me acuesto').subjuntivo).toEqual([
      'me acueste', 'te acuestes', 'se acueste', 'nos acostemos', 'os acostéis', 'se acuesten',
    ])
  })

  it('changement de radical détecté depuis le yo : recordar, soler, sentirse, dormir', () => {
    expect(b1Forms('recordar', 'recuerdo').subjuntivo).toEqual(['recuerde', 'recuerdes', 'recuerde', 'recordemos', 'recordéis', 'recuerden'])
    expect(b1Forms('soler', 'suelo').subjuntivo).toEqual(['suela', 'suelas', 'suela', 'solamos', 'soláis', 'suelan'])
    expect(b1Forms('sentirse', 'me siento').subjuntivo).toEqual([
      'me sienta', 'te sientas', 'se sienta', 'nos sintamos', 'os sintáis', 'se sientan',
    ])
    expect(b1Forms('dormir', 'duermo').subjuntivo).toEqual(['duerma', 'duermas', 'duerma', 'durmamos', 'durmáis', 'duerman'])
    expect(b1Forms('seguir', 'sigo').subjuntivo[3]).toBe('sigamos')
    expect(b1Forms('vestir', 'visto').subjuntivo[4]).toBe('vistáis')
  })
})

describe('b1Forms — cas hors règles relevés en M8', () => {
  it('locution : seul le premier mot se conjugue', () => {
    expect(b1Forms('echar de menos', 'echo de menos').subjuntivo).toEqual([
      'eche de menos', 'eches de menos', 'eche de menos', 'echemos de menos', 'echéis de menos', 'echen de menos',
    ])
    expect(b1Forms('echar de menos', 'echo de menos').futuro[0]).toBe('echaré de menos')
  })

  it('oler (huelo), averiguar (averigüe), enviar (envíe, enviemos), conseguir (consigamos)', () => {
    expect(b1Forms('oler', 'huelo').subjuntivo).toEqual(['huela', 'huelas', 'huela', 'olamos', 'oláis', 'huelan'])
    expect(b1Forms('oler', 'huelo').imperfecto[0]).toBe('olía')
    expect(b1Forms('averiguar', 'averiguo').subjuntivo).toEqual([
      'averigüe', 'averigües', 'averigüe', 'averigüemos', 'averigüéis', 'averigüen',
    ])
    expect(b1Forms('enviar', 'envío').subjuntivo).toEqual(['envíe', 'envíes', 'envíe', 'enviemos', 'enviéis', 'envíen'])
    expect(b1Forms('reunirse', 'me reúno').subjuntivo[3]).toBe('nos reunamos')
    expect(b1Forms('conseguir', 'consigo').subjuntivo).toEqual([
      'consiga', 'consigas', 'consiga', 'consigamos', 'consigáis', 'consigan',
    ])
  })

  it('échoue sur un infinitif accentué (reír) ou une forme « yo » inattendue', () => {
    expect(() => b1Forms('reír', 'río')).toThrow(/à la main/)
    expect(() => b1Forms('hablar', 'hablas')).toThrow(/inattendue/)
  })

  it('redonne exactement les formes relues de verbs.json', () => {
    for (const verb of verbs) {
      const computed = b1Forms(verb.infinitive, verb.forms.presente[0])
      for (const tense of B1_TENSE_LIST) expect(computed[tense], `${verb.id} ${tense}`).toEqual(verb.forms[tense])
    }
  })
})
