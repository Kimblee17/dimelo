/**
 * Candidats à la curation depuis l'export Anki (spec M6 § 1).
 * Usage : node scripts/import-anki.ts [export.txt]   (Node 24 lit le TypeScript directement)
 * Écrit sources/out/candidats.json. Lancer d'abord scripts/extract-pdf.ts pour le champ `inPdf`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeEs, parseAnkiExport, top5000Candidates } from './lib/anki.ts'

const input = process.argv[2] ?? 'sources/anki/Tous les paquets.txt'
const outDir = 'sources/out'

/** Formes déjà présentes dans le contenu : `es` et réponses acceptées des items, infinitifs. */
function knownForms(): Set<string> {
  const known = new Set<string>()
  const dir = 'src/content/items'
  for (const file of readdirSync(dir)) {
    for (const item of JSON.parse(readFileSync(join(dir, file), 'utf8')) as { es: string; accept?: string[] }[]) {
      for (const form of [item.es, ...(item.accept ?? [])]) known.add(normalizeEs(form))
    }
  }
  for (const verb of JSON.parse(readFileSync('src/content/verbs.json', 'utf8')) as { infinitive: string }[]) {
    known.add(normalizeEs(verb.infinitive))
  }
  return known
}

const pdfFile = join(outDir, 'pdf-mots.json')
const pdfWords = new Set<string>(existsSync(pdfFile) ? (JSON.parse(readFileSync(pdfFile, 'utf8')) as string[]) : [])
if (pdfWords.size === 0) console.warn('pdf-mots.json absent : champ inPdf à false partout')

const notes = parseAnkiExport(readFileSync(input, 'utf8'))
const candidates = top5000Candidates(notes, knownForms(), pdfWords)
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'candidats.json'), JSON.stringify(candidates, null, 1))
console.log(`${notes.length} notes lues, ${candidates.length} candidats (${candidates.filter((c) => c.inPdf).length} vus dans les PDF)`)
