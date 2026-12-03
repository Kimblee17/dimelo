import type { Level, Mission, Stage } from '../content/types'
import type { AiModel } from '../storage/db'

/** Ce qui peut mal tourner avec l'IA, en termes utiles à l'interface (design M7 § 7). */
export type AiErrorKind = 'offline' | 'badKey' | 'noCredit' | 'rateLimited' | 'refusal' | 'unavailable' | 'invalidOutput'

export class AiError extends Error {
  /**
   * @param detail Détail technique facultatif (statut et message de l'API), affiché en petit pour
   * diagnostiquer depuis le téléphone, sans console.
   */
  constructor(
    readonly kind: AiErrorKind,
    readonly detail?: string,
  ) {
    super(detail ? `IA : ${kind} (${detail})` : `IA : ${kind}`)
    this.name = 'AiError'
  }
}

/** Tokens consommés par une requête. */
export interface AiUsage {
  input: number
  output: number
  cacheWrite: number
  cacheRead: number
}

/** Une réponse libre incertaine à faire juger (design M7 § 4). */
export interface JudgeRequest {
  /** Consigne telle que l'utilisateur l'a vue, en français (avec la réplique du personnage s'il y en a une). */
  taskFr: string
  /** Réponse de l'utilisateur. */
  answer: string
  /** Réponse modèle. */
  model: string
  /** Autres réponses justes prévues par le contenu. */
  accepted?: string[]
  /** Mots-clés attendus (situation) : chaque groupe donne ses variantes. */
  keywords?: string[][]
  /** Niveau de l'item jugé (B1 : saison 2) ; A1-A2 par défaut. */
  level?: Level
}

export type Verdict = 'correct' | 'acceptable' | 'incorrect'

export interface JudgeResult {
  verdict: Verdict
  /** Phrase corrigée, si la réponse n'est pas parfaite. */
  correction?: string
  /** Explication courte, en français. */
  explicationFr?: string
}

/** Mot en cours d'apprentissage transmis à l'IA pour qu'elle le réemploie. */
export interface ConversationWord {
  id: string
  es: string
  fr: string
}

export interface ConversationSetup {
  mission: Mission
  stage: Stage
  words: ConversationWord[]
}

/** Une réplique de la conversation. */
export interface TranscriptLine {
  speaker: 'npc' | 'learner'
  text: string
}

export interface TurnResult {
  replyEs: string
  /** Sous-objectifs atteints à ce tour (identifiants de la mission). */
  stepsDone: string[]
  missionComplete: boolean
}

export interface Correction {
  learnerEs: string
  betterEs: string
  whyFr: string
}

export interface DebriefResult {
  /** Mots bien employés (identifiants transmis). */
  used: string[]
  /** Mots ratés ou demandés en français. */
  missed: string[]
  corrections: Correction[]
}

/** Une conversation en cours : l'historique est gardé par l'objet. */
export interface Conversation {
  /** Envoie la réplique de l'utilisateur ; en cas d'échec, elle est retirée de l'historique (on peut réessayer). */
  send(text: string, signal?: AbortSignal): Promise<TurnResult>
  /** Bilan de la conversation. */
  debrief(transcript: TranscriptLine[], signal?: AbortSignal): Promise<DebriefResult>
}

export interface AiService {
  /** Petite requête pour vérifier la clé. */
  test(): Promise<void>
  /** `signal` annule la requête (délai dépassé, carte quittée) : elle n'est plus attendue ni relancée. */
  judge(request: JudgeRequest, signal?: AbortSignal): Promise<JudgeResult>
  converse(setup: ConversationSetup): Conversation
}

export interface AiConfig {
  apiKey: string
  model: AiModel
  /** Appelé après chaque requête facturée. */
  onUsage: (usage: AiUsage) => void
}

export type AiConnector = (config: AiConfig) => AiService
