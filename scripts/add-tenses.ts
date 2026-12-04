/**
 * Complète src/content/verbs.json avec les temps de la saison 2 qui manquent (imparfait, futur,
 * conditionnel, subjonctif présent), calculés par scripts/lib/tenses.ts. Un temps déjà présent
 * n'est jamais remplacé : une forme corrigée à la main reste telle quelle.
 * Le script échoue sur un verbe que le générateur ne sait pas conjuguer (reír) : relire chaque nouveau verbe.
 * Usage : node scripts/add-tenses.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { B1_TENSE_LIST, b1Forms } from './lib/tenses.ts'

const path = 'src/content/verbs.json'
type RawVerb = { id: string; infinitive: string; forms: Record<string, string[]> } & Record<string, unknown>
const verbs = JSON.parse(readFileSync(path, 'utf8')) as RawVerb[]

let added = 0
for (const verb of verbs) {
  const missing = B1_TENSE_LIST.filter((tense) => !verb.forms[tense])
  if (missing.length === 0) continue
  // Lève une erreur sur un verbe hors des règles du générateur (reír) : l'écrire à la main.
  const computed = b1Forms(verb.infinitive, verb.forms.presente[0])
  for (const tense of missing) {
    verb.forms[tense] = computed[tense]
    added++
  }
}

// Même mise en forme que le fichier : une ligne pour l'en-tête du verbe, une ligne par temps.
const json = (value: unknown) => JSON.stringify(value).replaceAll('","', '", "').replaceAll('":', '": ').replaceAll(',"', ', "')
const blocks = verbs.map((verb) => {
  const head = Object.entries(verb)
    .filter(([key]) => key !== 'forms')
    .map(([key, value]) => `${JSON.stringify(key)}: ${json(value)}`)
    .join(', ')
  const tenses = Object.entries(verb.forms)
    .map(([tense, forms]) => `      ${JSON.stringify(tense)}: ${json(forms)}`)
    .join(',\n')
  return `  { ${head},\n    "forms": {\n${tenses} } }`
})
writeFileSync(path, `[\n${blocks.join(',\n')}\n]\n`)
console.log(`${added} temps ajoutés.`)
