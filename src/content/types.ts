export type StageId = string
export type Level = 'A1' | 'A2'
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
}

export interface Stage {
  id: StageId
  order: number
  city: string
  title: string
  theme: string
}

export interface Content {
  stages: Stage[]
  items: Item[]
  itemsById: Map<string, Item>
}
