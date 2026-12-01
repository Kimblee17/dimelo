import type { Content, Item, Level } from './types'

/** Étape « Mon carnet » : hors du voyage, sans scène ni place sur la carte (spec M6 § 3). */
export const CARNET_ID = 'carnet'
/** Étape à partir de laquelle les mots A2 du carnet s'ouvrent (première où l'A2 arrive en nombre). */
export const CARNET_A2_STAGE = 'santiago'

/** Mot ajouté par l'utilisateur (spec § 9, `UserItem`). */
export interface UserItem extends Item {
  source: 'user'
  createdAt: string
}

/** Saisie du formulaire d'ajout ou de modification. */
export interface UserItemInput {
  es: string
  fr: string
  tag?: string
  level?: Level
  /** Phrase d'exemple : si elle contient le mot, elle devient une phrase à trous (palier 2). */
  example?: string
}

const ARTICLE = /^(el|la|los|las|un|una|unos|unas)\s+/i

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Trouve le mot dans la phrase (sans tenir compte de la casse), d'abord tel quel, puis sans son
 * article : « el perro » dans « Tengo un perro » → `Tengo un ___`, réponse « perro ».
 */
export function clozeFrom(example: string, es: string): { es: string; answer: string } | undefined {
  const sentence = example.trim()
  const forms = [es.trim(), es.trim().replace(ARTICLE, '')].filter((form, i, all) => form !== '' && all.indexOf(form) === i)
  for (const form of forms) {
    const match = new RegExp(`(^|[^\\p{L}])(${escape(form)})(?=[^\\p{L}]|$)`, 'iu').exec(sentence)
    if (!match) continue
    const start = match.index + match[1].length
    return { es: sentence.slice(0, start) + '___' + sentence.slice(start + match[2].length), answer: match[2] }
  }
  return undefined
}

/** Construit (ou reconstruit, en gardant id et date) un mot de l'utilisateur. */
export function makeUserItem(input: UserItemInput, id: string, createdAt: string): UserItem {
  const es = input.es.trim()
  const fr = input.fr.trim()
  const cloze = input.example ? clozeFrom(input.example, es) : undefined
  const tag = input.tag?.trim()
  const article = /^(\S+)\s/.exec(es)?.[1].toLowerCase()
  const gender = article === 'el' || article === 'los' ? 'm' : article === 'la' || article === 'las' ? 'f' : undefined
  // Article indéfini : la consigne ne le demande pas, la forme nue est donc acceptée.
  const bare = es.replace(/^(un|una|unos|unas)\s+/i, '')
  return {
    id,
    kind: es.includes(' ') && !ARTICLE.test(es) ? 'phrase' : 'word',
    es,
    fr,
    ...(gender && { gender }),
    accept: bare !== es ? [bare] : [],
    level: input.level ?? 'A2',
    stageId: CARNET_ID,
    tags: tag ? [tag] : [],
    source: 'user',
    createdAt,
    ...(cloze && { cloze: [{ es: cloze.es, fr, answer: cloze.answer }] }),
  }
}

/** Phrase d'exemple d'un mot de l'utilisateur, pour préremplir le formulaire de modification. */
export function exampleOf(item: Item): string | undefined {
  const cloze = item.cloze?.[0]
  return cloze ? cloze.es.replace('___', cloze.answer) : undefined
}

/** Ajoute les mots de l'utilisateur au contenu, après tout le reste. */
export function withUserItems(base: Content, userItems: UserItem[]): Content {
  if (userItems.length === 0) return base
  const items = [...base.items, ...userItems]
  return { ...base, items, itemsById: new Map(items.map((item) => [item.id, item])) }
}

/**
 * Mêle les nouveautés du voyage et du carnet : au plus une sur trois vient du carnet tant que le
 * voyage en a ; ensuite, le carnet prend le relais (spec M6 § 3).
 */
export function mixWithCarnet<T>(journey: T[], carnet: T[]): T[] {
  const out: T[] = []
  let j = 0
  let c = 0
  while (j < journey.length || c < carnet.length) {
    for (let n = 0; n < 2 && j < journey.length; n++) out.push(journey[j++])
    if (c < carnet.length) out.push(carnet[c++])
  }
  return out
}
