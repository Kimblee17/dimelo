import { LEVELS, type Item, type Mission, type Scene, type Stage, type Verb } from './types'
import { TENSES } from './verbs'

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
  if (!LEVELS.includes(r.level as Item['level'])) return `${id} : level invalide`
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
  if (r.sentences !== undefined) {
    if (!Array.isArray(r.sentences)) return `${id} : sentences doit être une liste`
    for (const s of r.sentences as Record<string, unknown>[]) {
      if (!isText(s?.es) || !isText(s?.fr)) return `${id} : phrase incomplète`
      if (!isTextList(s.accept)) return `${id} : sentences.accept doit être une liste`
    }
  }
  if (r.situations !== undefined) {
    if (!Array.isArray(r.situations)) return `${id} : situations doit être une liste`
    for (const s of r.situations as Record<string, unknown>[]) {
      if (!isText(s?.promptEs) || !isText(s?.promptFr) || !isText(s?.modelEs)) return `${id} : situation incomplète`
      const groups = s.keywords
      if (!Array.isArray(groups) || groups.length === 0 || !groups.every((g) => isTextList(g) && g.length > 0 && g.every(isText))) {
        return `${id} : situation sans mots-clés`
      }
    }
  }
  return null
}

/** Renvoie un message d'erreur, ou null si le verbe est valide (6 formes par temps). */
export function validateVerb(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'verbe qui n’est pas un objet'
  const r = raw as Record<string, unknown>
  if (!isText(r.id)) return 'verbe sans id'
  const id = r.id
  if (!isText(r.infinitive) || !isText(r.fr)) return `${id} : infinitif ou fr manquant`
  if (typeof r.irregular !== 'boolean') return `${id} : irregular invalide`
  if (!LEVELS.includes(r.level as Item['level'])) return `${id} : level invalide`
  if (!isText(r.stageId)) return `${id} : stageId manquant`
  if (!isTextList(r.tags)) return `${id} : tags doit être une liste`
  const forms = r.forms as Record<string, unknown> | undefined
  if (typeof forms !== 'object' || forms === null) return `${id} : formes manquantes`
  for (const tense of TENSES) {
    const list = forms[tense]
    if (!isTextList(list) || list.length !== 6 || !list.every(isText)) return `${id} : il faut 6 formes au ${tense}`
  }
  return null
}

export function validateVerbs(raws: unknown[]): { verbs: Verb[]; errors: string[] } {
  const verbs: Verb[] = []
  const errors: string[] = []
  const seen = new Set<string>()
  for (const raw of raws) {
    const error = validateVerb(raw)
    if (error) {
      errors.push(error)
      continue
    }
    const verb = raw as Verb
    if (seen.has(verb.id)) {
      errors.push(`${verb.id} : verbe en double`)
      continue
    }
    seen.add(verb.id)
    verbs.push(verb)
  }
  return { verbs, errors }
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

const isKeywordGroups = (groups: unknown) =>
  Array.isArray(groups) && groups.length > 0 && groups.every((g) => isTextList(g) && g.length > 0 && g.every(isText))

/** Renvoie un message d'erreur, ou null si la scène est valide (au moins 2 répliques complètes). */
export function validateScene(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'scène qui n’est pas un objet'
  const r = raw as Record<string, unknown>
  if (!isText(r.id)) return 'scène sans id'
  const id = r.id
  if (!isText(r.stageId) || !isText(r.title) || !isText(r.setting)) return `${id} : étape, titre ou mise en situation manquant`
  if (!Array.isArray(r.lines) || r.lines.length < 2) return `${id} : il faut au moins 2 répliques`
  for (const line of r.lines as Record<string, unknown>[]) {
    if (!isText(line?.npcEs) || !isText(line?.instructionFr) || !isText(line?.modelEs)) return `${id} : réplique incomplète`
    if (!isKeywordGroups(line.keywords)) return `${id} : réplique sans mots-clés`
  }
  return null
}

/** Valide les scènes : une seule par étape. */
export function validateScenes(raws: unknown[]): { scenes: Scene[]; errors: string[] } {
  const scenes: Scene[] = []
  const errors: string[] = []
  const stages = new Set<string>()
  for (const raw of raws) {
    const error = validateScene(raw)
    if (error) {
      errors.push(error)
      continue
    }
    const scene = raw as Scene
    if (stages.has(scene.stageId)) {
      errors.push(`${scene.id} : deuxième scène pour l’étape ${scene.stageId}`)
      continue
    }
    stages.add(scene.stageId)
    scenes.push(scene)
  }
  return { scenes, errors }
}

/** Renvoie un message d'erreur, ou null si la mission est valide (2 ou 3 sous-objectifs distincts). */
export function validateMission(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'mission qui n’est pas un objet'
  const r = raw as Record<string, unknown>
  if (!isText(r.id)) return 'mission sans id'
  const id = r.id
  if (!isText(r.stageId) || !isText(r.settingFr) || !isText(r.goalFr) || !isText(r.openingEs)) {
    return `${id} : étape, décor, objectif ou première réplique manquant`
  }
  const character = r.character as Record<string, unknown> | undefined
  if (!isText(character?.name) || !isText(character?.roleFr)) return `${id} : personnage incomplet`
  if (!Array.isArray(r.steps) || r.steps.length < 2 || r.steps.length > 3) return `${id} : il faut 2 ou 3 sous-objectifs`
  const ids = new Set<string>()
  for (const step of r.steps as Record<string, unknown>[]) {
    if (!isText(step?.id) || !isText(step?.fr)) return `${id} : sous-objectif incomplet`
    if (ids.has(step.id)) return `${id} : sous-objectif en double « ${step.id} »`
    ids.add(step.id)
  }
  return null
}

/** Valide les missions : une seule par étape. */
export function validateMissions(raws: unknown[]): { missions: Mission[]; errors: string[] } {
  const missions: Mission[] = []
  const errors: string[] = []
  const stages = new Set<string>()
  for (const raw of raws) {
    const error = validateMission(raw)
    if (error) {
      errors.push(error)
      continue
    }
    const mission = raw as Mission
    if (stages.has(mission.stageId)) {
      errors.push(`${mission.id} : deuxième mission pour l’étape ${mission.stageId}`)
      continue
    }
    stages.add(mission.stageId)
    missions.push(mission)
  }
  return { missions, errors }
}

/** Limites de l'Espagne, Canaries comprises : longitude puis latitude, minimum et maximum. */
const SPAIN_BOUNDS = { lon: [-18.5, 4.5], lat: [27.5, 44] } as const

const inSpain = (coords: unknown): boolean =>
  Array.isArray(coords) &&
  coords.length === 2 &&
  coords.every((v) => typeof v === 'number' && Number.isFinite(v)) &&
  coords[0] >= SPAIN_BOUNDS.lon[0] &&
  coords[0] <= SPAIN_BOUNDS.lon[1] &&
  coords[1] >= SPAIN_BOUNDS.lat[0] &&
  coords[1] <= SPAIN_BOUNDS.lat[1]

/** Erreurs de la liste des étapes : ordres 1, 2, 3… sans trou, saison 1 ou 2 qui ne redescend jamais, ville en Espagne. */
export function validateStages(stages: Stage[]): string[] {
  const errors: string[] = []
  const sorted = [...stages].sort((a, b) => a.order - b.order)
  sorted.forEach((stage, index) => {
    if (stage.order !== index + 1) errors.push(`${stage.id} : ordre ${stage.order}, attendu ${index + 1}`)
    if (stage.season !== 1 && stage.season !== 2) errors.push(`${stage.id} : saison invalide`)
    else if (index > 0 && stage.season < sorted[index - 1].season) errors.push(`${stage.id} : saison 1 après la saison 2`)
    if (!inSpain(stage.coords)) errors.push(`${stage.id} : coordonnées absentes ou hors d’Espagne`)
  })
  return errors
}
