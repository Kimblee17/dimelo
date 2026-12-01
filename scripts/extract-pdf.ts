/**
 * Vocabulaire des PDF de `sources/pdf/` (spec M6 § 1) : seule la liste des mots est gardée,
 * jamais les phrases des livres. Nécessite `pdftotext` (fourni par Git pour Windows, poppler).
 * Usage : node scripts/extract-pdf.ts   → sources/out/pdf-mots.json
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { wordsOf } from './lib/anki.ts'

const dir = 'sources/pdf'
const words = new Set<string>()
for (const file of readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.pdf'))) {
  let text: string
  try {
    text = execFileSync('pdftotext', ['-enc', 'UTF-8', join(dir, file), '-'], { encoding: 'utf8', maxBuffer: 1 << 28 })
  } catch {
    console.error('pdftotext introuvable ou en échec : installez poppler (ou Git pour Windows) et réessayez.')
    process.exit(1)
  }
  for (const word of wordsOf(text)) words.add(word)
  console.log(`${file} : ${words.size} mots distincts cumulés`)
}
mkdirSync('sources/out', { recursive: true })
writeFileSync('sources/out/pdf-mots.json', JSON.stringify([...words].sort()))
