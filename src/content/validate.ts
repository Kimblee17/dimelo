import type { Item } from './types'

export interface ValidationResult {
  items: Item[]
  errors: string[]
}

const KINDS = ['word', 'phrase', 'verb']
const SOURCES = ['core', 'anki', 'pdf', 'user']

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const isTextList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')

/** Renvoie un message d'erreur, ou null si l'item est valide. */
export function validateItem(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'item qui n’est pas un objet'
  const r = raw as Record<string, unknown>
  if (!isText(r.id)) return 'id manquant'
  const id = r.id
  if (!KINDS.includes(r.kind as string)) return `${id} : kind invalide`
  if (!isText(r.es) || !isText(r.fr)) return `${id} : es ou fr manquant`
  if (!isTextList(r.accept)) return `${id} : accept doit être une liste`
  if (r.level !== 'A1' && r.level !== 'A2') return `${id} : level invalide`
  if (!isText(r.stageId)) return `${id} : stageId manquant`
  if (!isTextList(r.tags)) return `${id} : tags doit être une liste`
  if (!SOURCES.includes(r.source as string)) return `${id} : source invalide`
  if (r.gender !== undefined) {
    if (r.gender !== 'm' && r.gender !== 'f') return `${id} : gender invalide`
    const article = r.es.split(' ')[0].toLowerCase()
    const expected = r.gender === 'm' ? ['el', 'los'] : ['la', 'las']
    if (!expected.includes(article)) return `${id} : l’article ne correspond pas au genre`
  }
  if (r.cloze !== undefined) {
    if (!Array.isArray(r.cloze)) return `${id} : cloze doit être une liste`
    for (const c of r.cloze as Record<string, unknown>[]) {
      if (!isText(c?.es) || !isText(c?.fr) || !isText(c?.answer)) return `${id} : cloze incomplet`
      if (!c.es.includes('___')) return `${id} : cloze sans "___"`
      if (c.accept !== undefined && !isTextList(c.accept)) return `${id} : cloze.accept doit être une liste`
    }
  }
  return null
}

export function validateItems(raws: unknown[]): ValidationResult {
  const items: Item[] = []
  const errors: string[] = []
  const seen = new Set<string>()
  for (const raw of raws) {
    const error = validateItem(raw)
    if (error) {
      errors.push(error)
      continue
    }
    const item = raw as Item
    if (seen.has(item.id)) {
      errors.push(`${item.id} : id en double`)
      continue
    }
    seen.add(item.id)
    items.push(item)
  }
  return { items, errors }
}
