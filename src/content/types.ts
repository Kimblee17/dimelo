export type StageId = string
export type Level = 'A1' | 'A2' | 'B1'
export const LEVELS: Level[] = ['A1', 'A2', 'B1']
export type Gender = 'm' | 'f'

export interface Cloze {
  /** Phrase espagnole contenant "___" à la place de la réponse. */
  es: string
  /** Traduction française de la phrase complète. */
  fr: string
  answer: string
  accept?: string[]
}

export interface Sentence {
  fr: string
  es: string
  accept: string[]
}

export interface Situation {
  promptEs: string
  promptFr: string
  keywords: string[][]
  modelEs: string
}

/** Temps verbaux, dans l'ordre où le voyage les introduit (spec § 5.7, saison 2 § 2). `subjuntivo` : subjonctif présent. */
export type Tense = 'presente' | 'perfecto' | 'indefinido' | 'imperfecto' | 'futuro' | 'condicional' | 'subjuntivo'

/** Les 6 personnes : yo, tú, él/ella/usted, nosotros, vosotros, ellos/ellas/ustedes. */
export type Person = 0 | 1 | 2 | 3 | 4 | 5

export type Forms = [string, string, string, string, string, string]

export interface Verb {
  id: string
  infinitive: string
  fr: string
  irregular: boolean
  level: Level
  stageId: StageId
  tags: string[]
  forms: Record<Tense, Forms>
}

export interface Item {
  id: string
  kind: 'word' | 'phrase' | 'verb'
  es: string
  fr: string
  accept: string[]
  gender?: Gender
  level: Level
  stageId: StageId
  tags: string[]
  cloze?: Cloze[]
  sentences?: Sentence[]
  situations?: Situation[]
  source: 'core' | 'anki' | 'pdf' | 'user'
  /** Items de conjugaison : un couple (verbe, temps), par exemple `verb:tener:presente` (spec § 5.1). */
  verb?: { verbId: string; tense: Tense }
}

export interface Stage {
  id: StageId
  order: number
  city: string
  title: string
  theme: string
  /** Point de grammaire mis en avant (spec § 6). */
  grammar: string
  /** Saison du voyage : 1 (le voyage, A1-A2) ou 2 (la nouvelle vie, B1). */
  season: 1 | 2
  /** Position de la ville sur la carte du voyage : longitude, latitude (degrés). */
  coords: [number, number]
}

/** Réplique d'une scène : réponse libre vérifiée par mots-clés, comme une situation (spec § 6). */
export interface SceneLine {
  npcEs: string
  instructionFr: string
  keywords: string[][]
  modelEs: string
}

export interface Scene {
  id: string
  stageId: StageId
  title: string
  /** Mise en situation, en français. */
  setting: string
  lines: SceneLine[]
}

export interface MissionStep {
  id: string
  /** Sous-objectif, en français. */
  fr: string
}

/** Mission d'une conversation avec l'IA (design M7 § 2). */
export interface Mission {
  id: string
  stageId: StageId
  character: { name: string; roleFr: string }
  settingFr: string
  goalFr: string
  steps: MissionStep[]
  /** Première réplique du personnage. */
  openingEs: string
}

export interface Content {
  stages: Stage[]
  items: Item[]
  itemsById: Map<string, Item>
  verbsById: Map<string, Verb>
  /** Scène de chaque étape qui en a une. */
  scenesByStage: Map<StageId, Scene>
  /** Mission de conversation de chaque étape qui en a une (mode IA). */
  missionsByStage: Map<StageId, Mission>
}
