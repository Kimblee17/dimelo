/**
 * Lecture de l'export texte d'Anki (« Notes en texte brut ») et sélection des candidats
 * du paquet « Essential Spanish Vocabulary Top 5000 » (spec M6 § 1). Fonctions pures.
 */

import { normalizeEs } from '../../src/content/normalize.ts'

export { normalizeEs }

export const TOP5000_DECK = 'Essential Spanish Vocabulary Top 5000'

/** Natures grammaticales écartées : mots-outils déjà couverts par le socle ou peu utiles seuls. */
const SKIPPED_POS = new Set(['art', 'prep', 'conj', 'pron', 'num', 'interj', 'se'])

export interface AnkiNote {
  guid: string
  notetype: string
  deck: string
  fields: string[]
}

export interface Candidate {
  guid: string
  es: string
  pos: string
  gender?: 'm' | 'f'
  en: string
  rank: number
  inPdf: boolean
}

/** Découpe une ligne TSV où un champ peut être entre guillemets (guillemets doublés à l'intérieur). */
export function splitTsv(line: string): string[] {
  const out: string[] = []
  let i = 0
  while (i <= line.length) {
    if (line[i] === '"') {
      let value = ''
      i++
      while (i < line.length) {
        if (line[i] === '"' && line[i + 1] === '"') {
          value += '"'
          i += 2
        } else if (line[i] === '"') {
          i++
          break
        } else value += line[i++]
      }
      out.push(value)
      i++ // tabulation
    } else {
      const end = line.indexOf('\t', i)
      const stop = end === -1 ? line.length : end
      out.push(line.slice(i, stop))
      i = stop + 1
    }
  }
  return out
}

/**
 * Lit l'export : en-têtes `#clé:valeur`, puis une note par ligne. Les colonnes du GUID, du type de
 * note et du paquet sont données par les en-têtes (numérotées à partir de 1).
 */
export function parseAnkiExport(text: string): AnkiNote[] {
  const headers = new Map<string, string>()
  const notes: AnkiNote[] = []
  for (const raw of text.split(/\r?\n/)) {
    if (raw === '') continue
    if (raw.startsWith('#')) {
      const sep = raw.indexOf(':')
      if (sep > 0) headers.set(raw.slice(1, sep), raw.slice(sep + 1))
      continue
    }
    const cols = splitTsv(raw)
    const col = (key: string) => {
      const n = Number(headers.get(key))
      return Number.isInteger(n) && n > 0 ? n - 1 : -1
    }
    const special = new Set([col('guid column'), col('notetype column'), col('deck column'), col('tags column')])
    notes.push({
      guid: cols[col('guid column')] ?? '',
      notetype: cols[col('notetype column')] ?? '',
      deck: cols[col('deck column')] ?? '',
      fields: cols.filter((_, index) => !special.has(index)),
    })
  }
  return notes
}

/** Retire HTML, entités courantes et balises son. */
export function cleanField(value: string): string {
  return value
    .replace(/\[sound:[^\]]*\]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

/** « duda (nf) » → `{ es: 'duda', pos: 'nf' }` ; « de (prep) de » → `{ es: 'de', pos: 'prep' }`. */
export function splitWord(value: string): { es: string; pos: string } {
  const match = /^(.*?)\s*\(([^)]*)\)/.exec(value)
  if (!match) return { es: value.trim(), pos: '' }
  return { es: match[1].trim(), pos: match[2].trim() }
}

export function genderOf(pos: string): 'm' | 'f' | undefined {
  if (pos === 'nm') return 'm'
  if (pos === 'nf' || pos === 'nf el') return 'f'
  return undefined
}

/**
 * Candidats du Top 5000 : champ 1 « mot (nature) », champ 3 traduction anglaise, champ 5 rang.
 * Écarte les mots-outils, les mots déjà connus (forme normalisée) et les doublons ; tri par rang.
 */
export function top5000Candidates(notes: AnkiNote[], known: Set<string>, pdfWords: Set<string>): Candidate[] {
  const seen = new Set<string>()
  const out: Candidate[] = []
  for (const note of notes) {
    if (note.deck !== TOP5000_DECK) continue
    const { es, pos } = splitWord(cleanField(note.fields[0] ?? ''))
    const rank = Number(cleanField(note.fields[4] ?? ''))
    if (!es || !Number.isFinite(rank) || rank < 1) continue
    if (pos.split(/[ ,]+/).some((p) => SKIPPED_POS.has(p))) continue
    const key = normalizeEs(es)
    // « este, esta » : connu si l'une des formes l'est déjà.
    const forms = [key, ...es.split(/\s*,\s*/).map(normalizeEs)]
    if (forms.some((form) => known.has(form)) || seen.has(key)) continue
    seen.add(key)
    const gender = genderOf(pos)
    out.push({
      guid: note.guid,
      es,
      pos,
      ...(gender ? { gender } : {}),
      en: cleanField(note.fields[2] ?? ''),
      rank,
      inPdf: pdfWords.has(key),
    })
  }
  return out.sort((a, b) => a.rank - b.rank)
}

/** Mots du texte (minuscules, sans accents) : sert à savoir si un candidat apparaît dans les livres. */
export function wordsOf(text: string): Set<string> {
  const words = new Set<string>()
  for (const token of text.split(/[^\p{L}]+/u)) {
    if (token.length < 2) continue
    words.add(normalizeEs(token))
  }
  return words
}
