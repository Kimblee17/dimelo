/**
 * Fusionne les lots curés (sources/out/lots/*.json) dans le contenu (spec M6 § 2) :
 * jusqu'à 10 mots par étape proposée, le reste dans src/content/items/carnet.json.
 * Écrit aussi sources/out/relecture.md (espagnol, français, phrases) pour la relecture.
 * Usage : node scripts/merge-curated.ts [--force]
 * Les mots déjà fusionnés sont refusés (doublons) et comptent dans le quota de leur étape.
 * En cas d'erreur, rien n'est écrit, sauf avec --force (les mots fautifs sont alors laissés de côté).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeEs } from '../src/content/normalize.ts'
import type { Item } from '../src/content/types.ts'
import { appendToJsonArray, journeyRules, mergeCurated, type CuratedWord } from './lib/curated.ts'

const itemsDir = 'src/content/items'
const lotsDir = 'sources/out/lots'
const candidates = JSON.parse(readFileSync('sources/out/candidats.json', 'utf8')) as { guid: string; rank: number }[]
const rankOf = new Map(candidates.map((c) => [c.guid, c.rank]))
const stages = JSON.parse(readFileSync('src/content/stages.json', 'utf8')) as { id: string; order: number }[]

const known = new Set<string>()
const alreadyPlaced = new Map<string, number>()
for (const file of readdirSync(itemsDir)) {
  for (const item of JSON.parse(readFileSync(join(itemsDir, file), 'utf8')) as Item[]) {
    known.add(normalizeEs(item.es))
    if (item.source === 'anki') alreadyPlaced.set(item.stageId, (alreadyPlaced.get(item.stageId) ?? 0) + 1)
  }
}
for (const verb of JSON.parse(readFileSync('src/content/verbs.json', 'utf8')) as { infinitive: string }[]) known.add(normalizeEs(verb.infinitive))

const words = readdirSync(lotsDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => JSON.parse(readFileSync(join(lotsDir, f), 'utf8')) as CuratedWord[])
const rules = journeyRules(new Map(stages.map((s) => [s.id, s.order])))
const result = mergeCurated(words, rankOf, new Set(stages.map((s) => s.id)), known, alreadyPlaced, rules)
if (result.errors.length > 0 && !process.argv.includes('--force')) {
  for (const error of result.errors) console.error(error)
  console.error(`${result.errors.length} erreurs : rien n'est écrit (corriger les lots, ou relancer avec --force).`)
  process.exit(1)
}

for (const [stageId, items] of result.byStage) {
  const file = join(itemsDir, `${stageId}.json`)
  writeFileSync(file, appendToJsonArray(readFileSync(file, 'utf8'), items))
}
const carnetFile = join(itemsDir, 'carnet.json')
writeFileSync(carnetFile, appendToJsonArray(readFileSync(carnetFile, 'utf8'), result.carnet))

const review = [...[...result.byStage].flatMap(([, items]) => items), ...result.carnet].map(
  (item) =>
    `- **${item.es}** — ${item.fr} (${item.level}, ${item.stageId})\n` +
    (item.cloze ?? []).map((c) => `  - ${c.es.replace('___', `[${c.answer}]`)} — ${c.fr}\n`).join('') +
    (item.sentences ?? []).map((s) => `  - ${s.es} — ${s.fr}\n`).join(''),
)
writeFileSync('sources/out/relecture.md', `# Mots importés à relire\n\n${review.join('')}`)

const placed = [...result.byStage.values()].reduce((n, items) => n + items.length, 0)
console.log(`${placed} mots dans les étapes, ${result.carnet.length} dans le carnet, ${result.skipped} écartés.`)
for (const error of result.errors) console.warn(`laissé de côté : ${error}`)
