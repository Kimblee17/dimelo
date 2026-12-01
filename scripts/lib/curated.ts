/**
 * Fusion des lots curés (spec M6 § 2) : chaque lot est une liste de mots préparés à partir des
 * candidats Anki. Fonctions pures, testées ; le script `merge-curated.ts` les applique aux fichiers.
 */
import { CARNET_ID } from '../../src/content/carnet.ts'
import { normalizeEs } from '../../src/content/normalize.ts'
import type { Cloze, Item, Level, Sentence } from '../../src/content/types.ts'

/** Mots d'un même lot ou de lots différents placés au plus dans chaque étape du voyage. */
export const PER_STAGE = 10

export interface CuratedWord {
  guid: string
  /** Mot écarté par la curation (trop rare, nom propre, sens flou…) : il n'est pas importé. */
  skip?: boolean
  es?: string
  fr?: string
  gender?: 'm' | 'f'
  accept?: string[]
  level?: Level
  tags?: string[]
  /** Étape du voyage proposée quand le thème colle ; sinon le mot va dans « Mon carnet ». */
  stage?: string | null
  cloze?: Cloze[]
  sentences?: Sentence[]
}

export interface MergeResult {
  /** Items à ajouter à chaque étape, dans l'ordre de fréquence. */
  byStage: Map<string, Item[]>
  carnet: Item[]
  errors: string[]
  skipped: number
}

/**
 * Transforme les mots curés en items : id `anki:<guid>`, source `anki`. Les étapes proposées
 * gardent les `PER_STAGE` mots les plus fréquents ; les autres vont dans le carnet. Les doublons
 * (même forme normalisée qu'un mot connu ou déjà importé) sont écartés avec une erreur.
 */
export function mergeCurated(
  words: CuratedWord[],
  rankOf: Map<string, number>,
  stageIds: Set<string>,
  known: Set<string>,
  /** Mots importés déjà présents dans chaque étape : ils comptent dans le quota. */
  alreadyPlaced: Map<string, number> = new Map(),
  /** Règles propres à l'étape (niveau, longueur des phrases) ; un mot qui ne les suit pas va dans le carnet. */
  fitsStage: (word: CuratedWord, stageId: string) => boolean = () => true,
): MergeResult {
  const errors: string[] = []
  const seen = new Set(known)
  const byStage = new Map<string, Item[]>()
  const carnet: Item[] = []
  let skipped = 0
  const sorted = [...words].sort((a, b) => (rankOf.get(a.guid) ?? Infinity) - (rankOf.get(b.guid) ?? Infinity))
  for (const word of sorted) {
    if (!rankOf.has(word.guid)) {
      errors.push(`${word.guid} : candidat inconnu`)
      continue
    }
    if (word.skip) {
      skipped++
      continue
    }
    const es = word.es?.trim() ?? ''
    const key = normalizeEs(es)
    if (seen.has(key)) {
      errors.push(`${word.guid} : « ${es} » existe déjà`)
      continue
    }
    const proposed = word.stage && stageIds.has(word.stage) ? word.stage : undefined
    if (word.stage && !proposed) errors.push(`${word.guid} : étape inconnue « ${word.stage} », mot placé dans le carnet`)
    const full = proposed !== undefined && (alreadyPlaced.get(proposed) ?? 0) + (byStage.get(proposed)?.length ?? 0) >= PER_STAGE
    const stageId = proposed !== undefined && !full && fitsStage(word, proposed) ? proposed : CARNET_ID
    const item: Item = {
      id: `anki:${word.guid}`,
      kind: es.includes(' ') && !/^(el|la|los|las)\s/i.test(es) ? 'phrase' : 'word',
      es,
      fr: word.fr?.trim() ?? '',
      ...(word.gender && { gender: word.gender }),
      accept: word.accept ?? [],
      level: word.level ?? 'A2',
      stageId,
      tags: word.tags ?? [],
      source: 'anki',
      ...(word.cloze && { cloze: word.cloze }),
      ...(word.sentences && { sentences: word.sentences }),
    }
    const problem = checkWord(item)
    if (problem) {
      errors.push(problem)
      continue
    }
    seen.add(key)
    if (stageId === CARNET_ID) carnet.push(item)
    else byStage.set(stageId, [...(byStage.get(stageId) ?? []), item])
  }
  return { byStage, carnet, errors, skipped }
}

/**
 * Règles du voyage (spec § 5.7), vérifiées par les tests du contenu : phrases de 6 mots au plus
 * dans les étapes 1 à 4, mots A2 seulement dans les étapes 6 à 10 (elles doivent rester surtout A2).
 */
export function journeyRules(orderOf: Map<string, number>) {
  return (word: CuratedWord, stageId: string): boolean => {
    const order = orderOf.get(stageId) ?? 0
    if (order <= 4 && (word.sentences ?? []).some((s) => s.es.trim().split(/\s+/).length > 6)) return false
    if (order >= 6 && word.level !== 'A2') return false
    return true
  }
}

/**
 * Contrôles de la curation. La validation complète du contenu (`validateItem`) tourne dans les tests :
 * elle n'est pas importable ici, Node ne résolvant pas les imports sans extension de `src/`.
 */
export function checkWord(item: Item): string | null {
  if (!item.es || !item.fr) return `${item.id} : es ou fr manquant`
  if (item.gender) {
    const article = item.es.split(' ')[0].toLowerCase()
    if (!(item.gender === 'm' ? ['el', 'los'] : ['la', 'las']).includes(article)) return `${item.id} : article et genre ne correspondent pas`
  }
  if (!item.cloze?.length) return `${item.id} : phrase à trous manquante`
  for (const cloze of item.cloze) {
    if (!cloze.es.includes('___') || !cloze.answer || !cloze.fr) return `${item.id} : phrase à trous incomplète`
  }
  if (!item.sentences?.length) return `${item.id} : phrase complète manquante`
  return null
}

/** Une ligne JSON par item, comme les fichiers de contenu écrits à la main. */
export function itemLines(items: Item[]): string[] {
  return items.map((item) => '  ' + JSON.stringify(item))
}

/** Ajoute des items à la fin d'un fichier de contenu (tableau JSON), sans toucher au reste. */
export function appendToJsonArray(text: string, items: Item[]): string {
  if (items.length === 0) return text
  const end = text.lastIndexOf(']')
  const head = text.slice(0, end).replace(/\s+$/, '')
  const sep = head.endsWith('[') ? '\n' : ',\n'
  return head + sep + itemLines(items).join(',\n') + '\n]\n'
}
