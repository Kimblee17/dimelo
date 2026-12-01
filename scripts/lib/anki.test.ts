import { describe, expect, it } from 'vitest'
import { cleanField, normalizeEs, parseAnkiExport, splitTsv, splitWord, top5000Candidates, TOP5000_DECK, wordsOf } from './anki.ts'

const EXPORT = [
  '#separator:tab',
  '#html:true',
  '#guid column:1',
  '#notetype column:2',
  '#deck column:3',
  '#tags column:9',
  `aa1\tBasic\t${TOP5000_DECK}\tduda (nf)\t<img src="x.jpg" />\tdoubt\t[sound:a.mp3]\t399\t1000 nf`,
  `"q#""b2"\tBasic\t${TOP5000_DECK}\tde (prep)&nbsp;de\t\tof, from\t\t2\t`,
  `cc3\tBasic\t${TOP5000_DECK}\tmover (v)\t\tto move\t\t402\t`,
  `dd4\tBasic\t${TOP5000_DECK}\tel billete (nm)\t\tticket\t\t900\t`,
  `ee5\tBasic\t${TOP5000_DECK}\tcalor (nm)\t\theat\t\t989\t`,
  `hh8\tBasic\t${TOP5000_DECK}\teste, esta (adj)\t\tthis\t\t29\t`,
  `ff6\tBasic\tAutre paquet\tperro (nm)\t\tdog\t\t10\t`,
  `gg7\tBasic\t${TOP5000_DECK}\tmover (v)\t\tto move (bis)\t\t1500\t`,
].join('\n')

describe('lecture de l’export Anki', () => {
  it('découpe le TSV avec guillemets doublés', () => {
    expect(splitTsv('"a""b"\tc\t')).toEqual(['a"b', 'c', ''])
  })

  it('lit les en-têtes et range les champs hors colonnes spéciales', () => {
    const notes = parseAnkiExport(EXPORT)
    expect(notes).toHaveLength(8)
    expect(notes[1].guid).toBe('q#"b2')
    expect(notes[0].fields[0]).toBe('duda (nf)')
    expect(notes[0].fields[4]).toBe('399')
  })

  it('nettoie HTML, entités et son', () => {
    expect(cleanField('<b>hola</b>&nbsp;[sound:x.mp3] it&#x27;s')).toBe("hola it's")
  })

  it('sépare mot et nature', () => {
    expect(splitWord('duda (nf)')).toEqual({ es: 'duda', pos: 'nf' })
    expect(splitWord('hola')).toEqual({ es: 'hola', pos: '' })
  })

  it('normalise sans accents ni article, garde ñ', () => {
    expect(normalizeEs('¿El Café?')).toBe('cafe')
    expect(normalizeEs('la mañana')).toBe('mañana')
  })

  it('sélectionne les candidats du Top 5000, triés, sans mots-outils, connus ni doublons', () => {
    const candidates = top5000Candidates(parseAnkiExport(EXPORT), new Set(['billete', 'esta']), new Set(['calor']))
    expect(candidates.map((c) => c.es)).toEqual(['duda', 'mover', 'calor'])
    expect(candidates[0]).toEqual({ guid: 'aa1', es: 'duda', pos: 'nf', gender: 'f', en: 'doubt', rank: 399, inPdf: false })
    expect(candidates[2].inPdf).toBe(true)
    expect(candidates[1].gender).toBeUndefined()
  })

  it('extrait les mots d’un texte', () => {
    expect([...wordsOf('Necesito un bolígrafo, ¿vale?')].sort()).toEqual(['boligrafo', 'necesito', 'un', 'vale'])
  })
})
