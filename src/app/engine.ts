import { addScore, leastRecentlyPlayed, recentScores } from '../challenges/records'
import {
  drawConjugationForms,
  recordKey,
  rotationAfter,
  type ChallengeKind,
  type PlannedChallenge,
  type ScoredChallenge,
} from '../challenges/rotation'
import { CARNET_A2_STAGE, CARNET_ID, makeUserItem, withUserItems, type UserItem, type UserItemInput } from '../content/carnet'
import { themeLabel } from '../content/themes'
import type { ConversationWord } from '../ai/types'
import type { Content, Item, Level, Mission, Person, Stage, Tense } from '../content/types'
import {
  applyRating,
  askedLevel,
  exerciseFor,
  isMastered,
  levelOfExercise,
  maxLevelFor,
  type LadderLevel,
} from '../ladder/ladder'
import { journeyOf, scenePassed, type Journey, type StageView } from '../journey/journey'
import {
  buildPlacement,
  placementResult,
  type PlacementAnswer,
  type PlacementResult,
  type PlacementStage,
} from '../placement/placement'
import { conversationRatings, pickWords } from '../mission/mission'
import { levelGauge, type LevelGauge } from '../progression/level'
import { burstThemes, conjugationOpen } from '../progression/challenges'
import { dayStreak, localDay, weekDays } from '../progression/streak'
import { TENSE_STAGE, unlockedTenses } from '../progression/tenses'
import { directRecallIds } from '../session/direct'
import { orderNewItems } from '../session/fresh'
import { budgetFor, composeSession, DEFAULT_TARGET_MIN, type ReviewCandidate, type SessionStep } from '../session/compose'
import { trimToPace } from '../session/pace'
import { pickPerson, updatePersonErrors } from '../session/person'
import { sessionPolicy, type FinishedSession } from '../session/policy'
import { weakTags } from '../session/weak'
import { deduceRating, DEFAULT_MS, referenceMs } from '../srs/rating'
import { deserializeCard, serializeCard, type Srs } from '../srs/scheduler'
import { createBackup, type Backup } from '../storage/backup'
import type { AiModel, ItemStateRow, SessionLogRow, StageProgressRow, TargetMin, TtsRate } from '../storage/db'
import type { Repo } from '../storage/repo'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../shared/types'

export interface AnswerInput {
  sessionId: string
  itemId: string
  exercise: ExerciseType
  outcome: Outcome
  ms: number
  hint: HintLevel
  input: InputMode
  /** Conjugaison : personne interrogée. */
  person?: Person
}

export interface SummaryItem {
  itemId: string
  es: string
  fr: string
}

export interface SessionSummary {
  done: number
  correct: number
  successRate: number
  newCount: number
  /** Temps d'exercice : durée des réponses, plus 8 s par découverte. */
  activeMs: number
  /** Items dont toutes les réponses de la session sont notées Good ou Easy. */
  succeeded: SummaryItem[]
  /** Items avec au moins une réponse Again ou Hard. */
  toReview: SummaryItem[]
  /** Items à réviser d'ici la fin de la journée de demain. */
  dueTomorrow: number
  streak: number
  /** Défi joué pendant la session, s'il y en a eu un (hors scène d'étape). */
  challenge?: { kind: ChallengeKind; label: string; score: number }
  /** Étape en cours à la fin de la session et sa progression (redesign § 5.3). */
  stage: SummaryStage
}

/** Progression de l'étape en cours, montrée au bilan. */
export interface SummaryStage {
  city: string
  order: number
  itemCount: number
  readyAfter: number
  /** Mots bien installés au début de la session ; absent si l'étape a changé pendant la session. */
  readyBefore?: number
  sceneAvailable: boolean
}

/** Résultat d'un défi, avec le record et la tendance (spec § 7). */
export interface ChallengeOutcome {
  score: number
  best: number
  /** Record avant cet essai ; absent au premier essai. */
  previousBest?: number
  /** Scores des 7 derniers essais, du plus ancien au plus récent (celui-ci compris). */
  recent: number[]
}

export interface HomeStats {
  due: number
  newAvailable: number
  introduced: number
  mastered: number
  streak: number
  /** Semaine en cours, du lundi au dimanche : au moins une session terminée ce jour-là. */
  week: boolean[]
  /** Une session commencée aujourd'hui peut être reprise. */
  resumable: boolean
  /** Rappel de sauvegarde : jamais faite, ou plus de 7 jours (spec § 12). */
  backupDue: boolean
  targetMin: TargetMin
  /** Étape en cours du voyage (spec § 6). */
  stage: StageView
  /** Toutes les étapes du voyage sont réussies (ou validées par le test). */
  journeyDone: boolean
  /** Premier lancement : proposer le test de positionnement (spec § 5.4). */
  placementOffered: boolean
  /** Jauge de niveau : part des items maîtrisés et niveau atteint (spec § 5.7). */
  levels: Record<Level, LevelGauge>
  /** La saison 2 est ouverte : sa première étape est débloquée (la jauge B1 s'affiche). */
  season2Open: boolean
  /** Annonce de la saison 2 : ouverte, et aucun item de sa première étape n'a encore été vu. */
  season2Announce: boolean
}

export interface StartedSession {
  sessionId: string
  steps: SessionStep[]
  /** Étape où reprendre (0 pour une nouvelle session). */
  index: number
  /** Mettre l'indice en avant après 5 s (rampe et session allégée). */
  nudgeHint: boolean
}

export interface Settings {
  targetMin: TargetMin
  /** Répondre à voix haute, si le navigateur le permet. */
  voice: boolean
  /** Lire les réponses à voix haute, si une voix es-ES est disponible. */
  audio: boolean
  ttsRate: TtsRate
  lastBackupAt?: string
  /** Modèle du mode IA. */
  aiModel: AiModel
  /** Dépense estimée du mode IA, absente tant qu'aucune requête n'a été faite. */
  aiSpend?: { usd: number; since: string }
}

/** Réglages modifiables depuis l'écran des réglages. */
export type SettingsPatch = Partial<Pick<Settings, 'targetMin' | 'voice' | 'audio' | 'ttsRate' | 'aiModel'>>

/** Mission de conversation d'une étape et son état (design M7 § 3). */
export interface MissionView {
  mission: Mission
  stage: Stage
  /** Étape visitée (en cours ou réussie) : la conversation est possible. */
  available: boolean
  /** Première réussite de la mission. */
  doneAt?: string
}

/** Résultat d'une conversation, tel que le moteur l'enregistre. */
export interface ConversationOutcome {
  /** Tous les sous-objectifs atteints. */
  succeeded: boolean
  /** Mots transmis à l'IA. */
  offered: string[]
  used: string[]
  missed: string[]
}

export const DEFAULT_TTS_RATE: TtsRate = 0.9

/** Un mot de « Mon carnet » et où en est l'utilisateur (spec M6 § 5). */
export interface CarnetEntry {
  item: Item
  /** Ajouté par l'utilisateur (modifiable, supprimable) ; sinon importé (peut être mis de côté). */
  mine: boolean
  status: 'new' | 'learning' | 'mastered' | 'hidden'
}

export interface Engine {
  /** Contenu, mots de l'utilisateur compris (à jour après tout appel asynchrone du moteur). */
  readonly content: Content
  homeStats(now: Date): Promise<HomeStats>
  /** Reprend la session du jour si elle n'est pas finie, sinon en compose une nouvelle. */
  startSession(now: Date): Promise<StartedSession>
  /**
   * Enregistre la suite de la session et la position atteinte. Renvoie les étapes gardées : si la
   * session a pris trop de retard, les dernières révisions sont retirées pour préserver le défi
   * (spec § 5.3, étape 7).
   */
  saveProgress(sessionId: string, steps: SessionStep[], index: number): Promise<SessionStep[]>
  discover(itemId: string, now: Date): Promise<void>
  answer(input: AnswerInput, now: Date): Promise<RatingValue>
  finishSession(sessionId: string, now: Date): Promise<SessionSummary>
  getSettings(): Promise<Settings>
  updateSettings(patch: SettingsPatch): Promise<void>
  exportBackup(now: Date): Promise<Backup>
  importBackup(backup: Backup): Promise<void>
  /** État du voyage : étapes, étape en cours, étapes débloquées (spec § 6). */
  journey(): Promise<Journey>
  /**
   * Enregistre une scène jouée : réussie si au plus une réplique est ratée. Une étape réussie
   * le reste ; la date retenue est celle de la première réussite. Refusée pour une étape
   * verrouillée ou à venir, ou sans exactement une note par réplique.
   */
  finishScene(stageId: string, ratings: RatingValue[], now: Date): Promise<boolean>
  /** Enregistre le score d'un défi : record, historique et défi joué par la session (spec § 7). */
  finishChallenge(sessionId: string, challenge: ScoredChallenge, score: number, now: Date): Promise<ChallengeOutcome>
  /** Questions du test de positionnement, sur les items pas encore introduits (spec § 5.4). */
  placementPlan(): Promise<PlacementStage[]>
  /**
   * Applique le test : items déjà connus au palier 2 avec une première révision Good, étapes
   * validées débloquées, test journalisé.
   */
  finishPlacement(played: PlacementStage[], answers: PlacementAnswer[], now: Date): Promise<PlacementResult>
  /** Test refusé au premier lancement : il n'est plus proposé (il reste dans les réglages). */
  skipPlacement(now: Date): Promise<void>
  /** Mots de « Mon carnet » : ceux de l'utilisateur (récents d'abord), puis les importés. */
  carnet(): Promise<CarnetEntry[]>
  /** Ajoute un mot au carnet ; lève une erreur si l'espagnol ou le français manque. */
  addUserItem(input: UserItemInput, now: Date): Promise<UserItem>
  updateUserItem(id: string, input: UserItemInput): Promise<UserItem>
  /** Supprime un mot de l'utilisateur et sa progression. */
  deleteUserItem(id: string): Promise<void>
  /** Met de côté (ou reprend) un mot importé du carnet : il n'est plus proposé. */
  setHidden(itemId: string, hidden: boolean, now: Date): Promise<void>
  /** Clé API Anthropic enregistrée sur l'appareil, s'il y en a une. */
  apiKey(): Promise<string | undefined>
  /** Enregistre la clé (espaces retirés) ; lève une erreur si elle est vide. */
  setApiKey(apiKey: string): Promise<void>
  deleteApiKey(): Promise<void>
  /** Ajoute une dépense estimée (dollars) au cumul. */
  addAiSpend(usd: number, now: Date): Promise<void>
  resetAiSpend(now: Date): Promise<void>
  /** Missions de conversation, dans l'ordre du voyage. */
  missions(): Promise<MissionView[]>
  /** Mots transmis à l'IA pour la mission d'une étape : jusqu'à 15 mots déjà vus (design M7 § 3). */
  conversationWords(stageId: string): Promise<ConversationWord[]>
  /**
   * Enregistre une conversation : révision Good ou Again pour les mots du bilan (une par mot,
   * seulement s'il est déjà vu), et première réussite de la mission.
   */
  finishConversation(stageId: string, outcome: ConversationOutcome, now: Date): Promise<void>
}

export interface EngineDeps {
  content: Content
  repo: Repo
  srs: Srs
  newId?: () => string
  /** Hasard dans [0, 1[ (tirage des personnes de conjugaison), injectable pour les tests. */
  random?: () => number
}

const TIMED_EXERCISES: ExerciseType[] = ['word', 'cloze', 'conjugation', 'sentence', 'situation']
const DAY_MS = 86_400_000
const BACKUP_REMINDER_MS = 7 * DAY_MS
/** Nombre de réponses récentes examinées pour repérer les points faibles. */
const WEAK_HISTORY = 1_000
/** Pendant la rampe, les seuils de rapidité partent des durées par défaut majorées de 50 % (spec § 5.5). */
const RAMP_SLACK = 1.5
const DISCOVERY_MS = DEFAULT_MS.word

const isFinished = (s: SessionLogRow) => s.endedAt !== undefined && s.done > 0

function checkInput(input: UserItemInput): void {
  if (input.es.trim() === '' || input.fr.trim() === '') throw new Error('Il faut le mot en espagnol et sa traduction.')
}

export function createEngine({ content: base, repo, srs, newId = () => crypto.randomUUID(), random = Math.random }: EngineDeps): Engine {
  /** Contenu courant : le contenu livré, plus les mots de l'utilisateur (chargés à la demande). */
  let content = base
  /** Mots importés mis de côté : ni nouveautés, ni révisions, ni défis. */
  let hidden = new Set<string>()
  let personal: Promise<void> | undefined
  /** Charge (une fois) les mots de l'utilisateur et les mots mis de côté. */
  function sync(): Promise<void> {
    personal ??= Promise.all([repo.allUserItems(), repo.allHiddenItems()]).then(
      ([userItems, hiddenRows]) => {
        content = withUserItems(base, [...userItems].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
        hidden = new Set(hiddenRows.map((row) => row.itemId))
      },
      (cause: unknown) => {
        personal = undefined
        throw cause
      },
    )
    return personal
  }
  /** À appeler après toute modification du carnet. */
  function resync(): Promise<void> {
    personal = undefined
    return sync()
  }

  /** Items de chaque étape qui comptent pour sa scène (les conjugaisons suivent leur propre logique). */
  const stageInputs = base.stages.map((stage) => ({
    stage,
    itemIds: base.items.filter((item) => item.stageId === stage.id && item.kind !== 'verb').map((item) => item.id),
    hasScene: base.scenesByStage.has(stage.id),
  }))

  function journeyFrom(states: ItemStateRow[], records: StageProgressRow[]): Journey {
    const ladders = new Map(states.map((s) => [s.itemId, s.ladder]))
    return journeyOf(stageInputs, (itemId) => ladders.get(itemId), records)
  }

  async function currentJourney(): Promise<{ states: ItemStateRow[]; records: StageProgressRow[]; journey: Journey }> {
    await sync()
    const [states, records] = await Promise.all([repo.allStates(), repo.allStageProgress()])
    return { states, records, journey: journeyFrom(states, records) }
  }

  const stageOrder = new Map(base.stages.map((stage) => [stage.id, stage.order]))
  /** Temps du point de grammaire d'une étape : le dernier introduit par elle ou avant elle (spec § 5.7). */
  const tenseOfStage = (order: number): Tense =>
    (Object.keys(TENSE_STAGE) as Tense[])
      .map((tense) => ({ tense, at: stageOrder.get(TENSE_STAGE[tense]) ?? Infinity }))
      .filter(({ at }) => at <= order)
      // Rangés par étape d'introduction, pas par l'ordre des clés de TENSE_STAGE.
      .sort((a, b) => a.at - b.at)
      .at(-1)?.tense ?? 'presente'

  /**
   * Ce qui peut être proposé : les items des étapes débloquées, et les conjugaisons des temps
   * qu'elles ont introduits (spec § 5.7). Les nouveautés viennent d'abord de l'étape en cours,
   * puis des autres étapes débloquées, dans l'ordre du voyage (spec § 5.3, étape 3) ; les conjugaisons
   * des étapes passées ont une place sur trois (`orderNewItems`). « Mon carnet »
   * fournit au plus une nouveauté sur trois tant que le voyage en a (spec M6 § 3) : ses mots A1 et
   * ceux de l'utilisateur sont toujours ouverts, ses mots A2 à partir de Santiago.
   */
  function accessOf(journey: Journey) {
    const unlocked = new Set(journey.unlocked)
    const tenses = unlockedTenses(unlocked)
    const isOpen = (item: Item) => {
      if (hidden.has(item.id)) return false
      if (item.stageId === CARNET_ID) return item.source === 'user' || item.level === 'A1' || unlocked.has(CARNET_A2_STAGE)
      return unlocked.has(item.stageId) && (item.verb === undefined || tenses.has(item.verb.tense))
    }
    const introducible = (introduced: Set<string>) => {
      const fresh = content.items.filter((item) => isOpen(item) && !introduced.has(item.id))
      const current = journey.current.stage.id
      const inJourney = fresh.filter((item) => item.stageId !== CARNET_ID)
      const carnet = fresh.filter((item) => item.stageId === CARNET_ID)
      return orderNewItems(
        inJourney,
        // Mots de l'utilisateur d'abord (le contenu les range du plus récent au plus ancien).
        [...carnet.filter((item) => item.source === 'user'), ...carnet.filter((item) => item.source !== 'user')],
        current,
      )
    }
    const isOpenState = (s: ItemStateRow) => {
      const item = content.itemsById.get(s.itemId)
      return item !== undefined && isOpen(item)
    }
    return { isOpen, introducible, isOpenState }
  }

  const isOpenToday = (s: SessionLogRow, now: Date) =>
    s.endedAt === undefined &&
    s.steps !== undefined &&
    (s.index ?? 0) < s.steps.length &&
    localDay(new Date(s.startedAt)) === localDay(now)

  const activeDays = (sessions: SessionLogRow[]) => sessions.filter(isFinished).map((s) => localDay(new Date(s.startedAt)))

  async function referenceDurations(): Promise<Map<ExerciseType, number>> {
    const entries = await Promise.all(
      TIMED_EXERCISES.map(async (exercise) => [exercise, referenceMs(exercise, await repo.recentCorrectMs(exercise))] as const),
    )
    return new Map(entries)
  }

  /** Durée estimée d'une étape : médiane de son type d'exercice, 8 s pour une découverte, rien pour le défi. */
  const estimator = (durations: Map<ExerciseType, number>) => (step: SessionStep) => {
    if (step.kind === 'exercise') return durations.get(step.exercise) ?? DEFAULT_MS[step.exercise]
    return step.kind === 'discover' ? DISCOVERY_MS : 0
  }

  /**
   * Défi du jour (spec § 7) : la scène de l'étape en cours si elle est disponible, sinon le premier
   * défi accessible de la rotation, en partant de celui qui suit le dernier joué.
   */
  async function planChallenge(states: ItemStateRow[], journey: Journey, sessions: SessionLogRow[]): Promise<PlannedChallenge | undefined> {
    if (journey.current.sceneAvailable) return { kind: 'scene', stageId: journey.current.stage.id }
    const { isOpen } = accessOf(journey)
    const records = new Map((await repo.allChallengeRecords()).map((record) => [record.key, record]))
    const ladders = new Map(states.map((s) => [s.itemId, s.ladder]))

    const burst = (): PlannedChallenge | undefined => {
      const words = content.items.filter((item) => item.kind === 'word' && isOpen(item))
      const known = words.flatMap((item) => {
        const ladder = ladders.get(item.id)
        return ladder === undefined ? [] : [{ tags: item.tags, ladder }]
      })
      const key = leastRecentlyPlayed(burstThemes(known).map((tag) => `burst:${tag}`), records)
      if (key === undefined) return undefined
      const tag = key.slice('burst:'.length)
      const themed = words.filter((item) => item.tags.includes(tag))
      return {
        kind: 'burst',
        tag,
        itemIds: themed.map((item) => item.id),
        known: themed.filter((item) => (ladders.get(item.id) ?? 0) >= 2).map((item) => item.id),
      }
    }

    const conjugation = (): PlannedChallenge | undefined => {
      const verbItems = states.flatMap((s) => {
        const item = content.itemsById.get(s.itemId)
        return item?.verb && isOpen(item) ? [item] : []
      })
      if (!conjugationOpen(verbItems.map((item) => item.verb!.verbId))) return undefined
      return { kind: 'conjugation', forms: drawConjugationForms(verbItems.map((item) => item.id), random) }
    }

    const express = (): PlannedChallenge | undefined => {
      const passed = journey.stages.filter((view) => view.state === 'done' && content.scenesByStage.has(view.stage.id))
      const key = leastRecentlyPlayed(passed.map((view) => `express:${view.stage.id}`), records)
      return key === undefined ? undefined : { kind: 'express', stageId: key.slice('express:'.length) }
    }

    const plans = { burst, conjugation, express }
    // Les sessions arrivent de la plus récente à la plus ancienne. Un défi prévu compte, même passé :
    // sinon un défi toujours passé reviendrait à chaque session.
    const lastOf = (s: SessionLogRow): ChallengeKind | undefined => {
      const planned = s.steps?.find((step) => step.kind === 'challenge')
      if (planned?.kind === 'challenge' && planned.challenge.kind !== 'scene') return planned.challenge.kind
      return s.challenge?.kind
    }
    const last = sessions.map(lastOf).find((kind) => kind !== undefined)
    for (const kind of rotationAfter(last)) {
      const plan = plans[kind]()
      if (plan) return plan
    }
    return undefined
  }

  function challengeLabel(kind: ChallengeKind, key: string): string {
    if (kind === 'burst') return `Rafale · ${themeLabel(key.slice('burst:'.length))}`
    if (kind === 'conjugation') return 'Contre-la-montre'
    const scene = content.scenesByStage.get(key.slice('express:'.length))
    return scene ? `Scène express · ${scene.title}` : 'Scène express'
  }

  async function getSettings(): Promise<Settings> {
    const row = await repo.getSettings()
    return {
      targetMin: row?.targetMin ?? DEFAULT_TARGET_MIN,
      voice: row?.voice ?? true,
      audio: row?.audio ?? true,
      ttsRate: row?.ttsRate ?? DEFAULT_TTS_RATE,
      lastBackupAt: row?.lastBackupAt,
      aiModel: row?.aiModel ?? 'opus',
      aiSpend: row?.aiSpend,
    }
  }

  /** File des écritures de réglages : chaque lecture-modification-écriture attend la précédente. */
  let settingsQueue: Promise<void> = Promise.resolve()

  function changeSettings(change: (settings: Settings) => Settings): Promise<void> {
    const run = settingsQueue.catch(() => {}).then(async () => {
      await repo.putSettings({ id: 'settings', ...change(await getSettings()) })
    })
    settingsQueue = run
    return run
  }

  /** Clôt une session : recalcule ses totaux à partir des réponses enregistrées. */
  async function finalize(session: SessionLogRow, endAt: Date) {
    const reviews = await repo.reviewsOfSession(session.id)
    const states = await repo.allStates()
    const endedAt = endAt.toISOString()
    const newIds = new Set(
      states.filter((s) => s.introducedAt >= session.startedAt && s.introducedAt <= endedAt).map((s) => s.itemId),
    )
    const correct = reviews.filter((r) => r.rating >= 3).length
    const old = reviews.filter((r) => !newIds.has(r.itemId))
    await repo.putSession({
      ...session,
      endedAt,
      done: reviews.length,
      success: reviews.length > 0 ? correct / reviews.length : 0,
      reviewSuccess: old.length > 0 ? old.filter((r) => r.rating >= 3).length / old.length : 0,
      reviewCount: old.length,
      newCount: newIds.size,
    })
    return { reviews, newIds, correct }
  }

  /** Clôt les sessions restées ouvertes un autre jour, ou déjà parcourues jusqu'au bout. */
  async function closeStaleSessions(now: Date): Promise<void> {
    for (const session of await repo.allSessions()) {
      if (session.endedAt !== undefined || isOpenToday(session, now)) continue
      const reviews = await repo.reviewsOfSession(session.id)
      const lastAt = reviews.map((r) => r.at).sort().at(-1) ?? session.startedAt
      await finalize(session, new Date(lastAt))
    }
  }

  const summaryItem = (itemId: string): SummaryItem => {
    const item = content.itemsById.get(itemId)
    return { itemId, es: item?.es ?? itemId, fr: item?.fr ?? '' }
  }

  return {
    get content() {
      return content
    },

    async homeStats(now) {
      await closeStaleSessions(now)
      const [{ states, journey }, sessions, settings, placements] = await Promise.all([
        currentJourney(),
        repo.allSessions(),
        getSettings(),
        repo.allPlacementLogs(),
      ])
      const { introducible, isOpenState } = accessOf(journey)
      const introduced = new Set(states.map((s) => s.itemId))
      // Seuls les items ouverts comptent : un état verrouillé (temps, étape) n'est jamais proposé en session.
      const open = states.filter(isOpenState)
      const mastered = open.filter((s) => isMastered(s, maxLevelFor(content.itemsById.get(s.itemId)!), s.card.stability))
      const lastBackup = settings.lastBackupAt ? new Date(settings.lastBackupAt).getTime() : undefined
      // Jauge : tous les items du voyage, ouverts ou non, comptent dans leur niveau (pas ceux du carnet).
      const byItem = new Map(states.map((s) => [s.itemId, s]))
      const levels = levelGauge(
        content.items.filter((item) => item.stageId !== CARNET_ID).map((item) => {
          const state = byItem.get(item.id)
          return { level: item.level, mastered: state !== undefined && isMastered(state, maxLevelFor(item), state.card.stability) }
        }),
        journey.stages.map((view) => ({ order: view.stage.order, done: view.state === 'done' })),
      )
      const firstOfSeason2 = journey.stages.find((view) => view.stage.season === 2)
      const season2Open = firstOfSeason2 !== undefined && (firstOfSeason2.state === 'open' || firstOfSeason2.state === 'done')
      const season2Announce =
        season2Open && !states.some((s) => content.itemsById.get(s.itemId)?.stageId === firstOfSeason2.stage.id)
      return {
        due: open.filter((s) => new Date(s.card.dueAt).getTime() <= now.getTime()).length,
        newAvailable: introducible(introduced).length,
        introduced: introduced.size,
        mastered: mastered.length,
        streak: dayStreak(activeDays(sessions), localDay(now)),
        week: weekDays(activeDays(sessions), now),
        resumable: sessions.some((s) => isOpenToday(s, now)),
        backupDue: sessions.some(isFinished) && (lastBackup === undefined || now.getTime() - lastBackup > BACKUP_REMINDER_MS),
        targetMin: settings.targetMin,
        stage: journey.current,
        journeyDone: journey.stages.every((view) => view.state === 'done'),
        placementOffered: placements.length === 0 && states.length === 0 && !sessions.some(isFinished),
        levels,
        season2Open,
        season2Announce,
      }
    },

    async startSession(now) {
      await closeStaleSessions(now)
      const sessions = await repo.allSessions()
      const open = sessions.find((s) => isOpenToday(s, now))
      if (open) {
        // Un mot supprimé ou mis de côté pendant la pause ne doit plus être proposé.
        await sync()
        const index = open.index ?? 0
        const playable = (step: SessionStep) => step.kind === 'challenge' || (content.itemsById.has(step.itemId) && !hidden.has(step.itemId))
        const steps = open.steps!.flatMap((step): SessionStep[] => {
          if (step.kind !== 'challenge' || step.challenge.kind !== 'burst') return playable(step) ? [step] : []
          const keep = (id: string) => content.itemsById.has(id) && !hidden.has(id)
          const burst = step.challenge
          return [{ ...step, challenge: { ...burst, itemIds: burst.itemIds.filter(keep), known: burst.known.filter(keep) } }]
        })
        const resumeAt = index - open.steps!.slice(0, index).filter((step) => !playable(step)).length
        if (steps.length !== open.steps!.length) await repo.putSession({ ...open, steps, index: resumeAt })
        return { sessionId: open.id, steps, index: resumeAt, nudgeHint: open.mode === 'light' || open.ramp === true }
      }

      const finished: FinishedSession[] = sessions
        .filter(isFinished)
        .map((s) => ({ success: s.success, reviewSuccess: s.reviewSuccess, reviewCount: s.reviewCount ?? 0 }))
      const policy = sessionPolicy(finished)
      const { targetMin } = await getSettings()
      const { states, records, journey } = await currentJourney()
      const { isOpen, introducible } = accessOf(journey)

      const stability = new Map<string, number>()
      const reviews: ReviewCandidate[] = states.flatMap((s) => {
        const item = content.itemsById.get(s.itemId)
        if (!item || !isOpen(item)) return []
        const card = deserializeCard(s.card)
        stability.set(s.itemId, card.stability)
        const level = askedLevel(s.ladder, maxLevelFor(item), policy)
        return [{ itemId: s.itemId, dueAt: card.dueAt, retrievability: srs.retrievability(card, now), exercise: exerciseFor(item, level) }]
      })
      const personErrors = new Map(states.map((s) => [s.itemId, s.personErrors]))

      const weak = weakTags(
        (await repo.recentReviews(WEAK_HISTORY)).flatMap((r) => {
          const item = content.itemsById.get(r.itemId)
          return item ? [{ tags: item.tags, rating: r.rating }] : []
        }),
      )
      const weakExtras = reviews
        .filter((r) => content.itemsById.get(r.itemId)!.tags.some((tag) => weak.has(tag)))
        .sort((a, b) => stability.get(a.itemId)! - stability.get(b.itemId)!)

      const challenge = await planChallenge(states, journey, sessions)
      const durations = await referenceDurations()
      const newItemIds = introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id)
      // Étapes validées par le test : leurs items non testés arrivent en rappel direct (spec § 5.4).
      const placed = new Set(records.filter((r) => r.validatedByPlacement).map((r) => r.stageId))
      const composed = composeSession({
        now,
        budgetMs: budgetFor(targetMin, challenge !== undefined),
        reviews,
        newItemIds,
        newPerSession: policy.newPerSession,
        recallExerciseOf: (itemId) => exerciseFor(content.itemsById.get(itemId)!, 1),
        directItemIds: directRecallIds(newItemIds, placed, content.itemsById),
        weakExtras,
        durationOf: (exercise) => durations.get(exercise) ?? DEFAULT_MS[exercise],
      })
      const { newCount } = composed
      // Chaque conjugaison porte sa personne, tirée maintenant : une session reprise la retrouve.
      const core = composed.steps.map((step) =>
        step.kind === 'exercise' && step.exercise === 'conjugation'
          ? { ...step, person: pickPerson(personErrors.get(step.itemId), random) }
          : step,
      )
      // Le défi vient en dernier (spec § 5.3, étape 6), jamais seul : sans cœur, pas de session.
      const steps: SessionStep[] = challenge && core.length > 0 ? [...core, { kind: 'challenge', challenge }] : core
      const estimateOf = estimator(durations)
      const sessionId = newId()
      await repo.putSession({
        id: sessionId,
        startedAt: now.toISOString(),
        targetMin,
        mode: policy.mode,
        ramp: policy.ramp,
        planned: steps.filter((s) => s.kind === 'exercise').length,
        done: 0,
        success: 0,
        reviewSuccess: 0,
        reviewCount: 0,
        newCount,
        steps,
        index: 0,
        plannedMs: core.reduce((total, step) => total + estimateOf(step), 0),
        stageAtStart: { stageId: journey.current.stage.id, ready: journey.current.readyCount },
      })
      return { sessionId, steps, index: 0, nudgeHint: policy.nudgeHint }
    },

    async saveProgress(sessionId, steps, index) {
      const session = await repo.getSession(sessionId)
      if (!session) throw new Error(`Session inconnue : ${sessionId}`)
      let kept = steps
      if (session.plannedMs !== undefined) {
        const [reviews, durations] = await Promise.all([repo.reviewsOfSession(sessionId), referenceDurations()])
        const discovered = steps.slice(0, index).filter((step) => step.kind === 'discover').length
        const elapsed = reviews.reduce((total, review) => total + review.ms, 0) + discovered * DISCOVERY_MS
        kept = trimToPace(steps, index, elapsed, session.plannedMs, estimator(durations))
      }
      await repo.putSession({ ...session, steps: kept, index })
      return kept
    },

    async discover(itemId, now) {
      await sync()
      if (!content.itemsById.has(itemId) || (await repo.getState(itemId))) return
      await repo.putState({
        itemId,
        card: serializeCard(srs.newCard(now)),
        ladder: 1,
        streakAtLevel: 0,
        introducedAt: now.toISOString(),
      })
    },

    async answer(input, now) {
      await sync()
      const item = content.itemsById.get(input.itemId)
      if (!item) throw new Error(`Item inconnu : ${input.itemId}`)
      const state = (await repo.getState(input.itemId)) ?? {
        itemId: input.itemId,
        card: serializeCard(srs.newCard(now)),
        ladder: 1 as LadderLevel,
        streakAtLevel: 0,
        introducedAt: now.toISOString(),
      }
      const session = await repo.getSession(input.sessionId)
      const reference = session?.ramp
        ? RAMP_SLACK * DEFAULT_MS[input.exercise]
        : referenceMs(input.exercise, await repo.recentCorrectMs(input.exercise))
      const rating = deduceRating({ outcome: input.outcome, ms: input.ms, hint: input.hint, referenceMs: reference })
      const card = srs.review(deserializeCard(state.card), rating, now)
      // Un item interrogé sous son palier (session allégée, rampe) ne monte pas (spec § 5.6).
      const exerciseLevel = levelOfExercise(input.exercise)
      const canClimb = exerciseLevel === undefined || exerciseLevel >= state.ladder
      const ladder = applyRating(state, rating, maxLevelFor(item), canClimb)
      const personErrors =
        input.exercise === 'conjugation' && input.person !== undefined
          ? { personErrors: updatePersonErrors(state.personErrors, input.person, rating === 1) }
          : {}
      await repo.putState({ ...state, ...ladder, ...personErrors, card: serializeCard(card) })
      await repo.addReview({
        itemId: input.itemId,
        sessionId: input.sessionId,
        exercise: input.exercise,
        outcome: input.outcome,
        rating,
        ms: input.ms,
        hint: input.hint,
        input: input.input,
        at: now.toISOString(),
      })
      return rating
    },

    async finishSession(sessionId, now) {
      await sync()
      const session = await repo.getSession(sessionId)
      if (!session) throw new Error(`Session inconnue : ${sessionId}`)
      const { reviews, newIds, correct } = await finalize(session, now)

      const byItem = new Map<string, RatingValue[]>()
      for (const review of [...reviews].sort((a, b) => a.at.localeCompare(b.at))) {
        byItem.set(review.itemId, [...(byItem.get(review.itemId) ?? []), review.rating])
      }
      const succeeded = [...byItem].filter(([, ratings]) => ratings.every((r) => r >= 3)).map(([id]) => summaryItem(id))
      const toReview = [...byItem].filter(([, ratings]) => ratings.some((r) => r <= 2)).map(([id]) => summaryItem(id))

      const [{ states, journey }, sessions] = await Promise.all([currentJourney(), repo.allSessions()])
      // Comme à l'accueil : un état verrouillé n'est jamais proposé, il ne compte pas.
      const open = states.filter(accessOf(journey).isOpenState)
      const endOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2).getTime()
      return {
        done: reviews.length,
        correct,
        successRate: reviews.length > 0 ? correct / reviews.length : 0,
        newCount: newIds.size,
        activeMs: reviews.reduce((sum, r) => sum + r.ms, 0) + newIds.size * DISCOVERY_MS,
        succeeded,
        toReview,
        dueTomorrow: open.filter((s) => new Date(s.card.dueAt).getTime() < endOfTomorrow).length,
        streak: dayStreak(activeDays(sessions), localDay(now)),
        stage: {
          city: journey.current.stage.city,
          order: journey.current.stage.order,
          itemCount: journey.current.itemCount,
          readyAfter: journey.current.readyCount,
          ...(session.stageAtStart?.stageId === journey.current.stage.id && { readyBefore: session.stageAtStart.ready }),
          sceneAvailable: journey.current.sceneAvailable,
        },
        ...(session.challenge && {
          challenge: {
            kind: session.challenge.kind,
            label: challengeLabel(session.challenge.kind, session.challenge.key),
            score: session.challenge.score,
          },
        }),
      }
    },

    getSettings,

    async updateSettings(patch) {
      await changeSettings((settings) => ({ ...settings, ...patch }))
    },

    async exportBackup(now) {
      await changeSettings((settings) => ({ ...settings, lastBackupAt: now.toISOString() }))
      return createBackup(await repo.exportAll(), now)
    },

    async importBackup(backup) {
      await repo.replaceAll({
        itemStates: backup.itemStates,
        reviewLogs: backup.reviewLogs,
        sessionLogs: backup.sessionLogs,
        settings: backup.settings,
        stageProgress: backup.stageProgress,
        challengeRecords: backup.challengeRecords,
        placementLogs: backup.placementLogs,
        userItems: backup.userItems,
        hiddenItems: backup.hiddenItems,
      })
      await resync()
    },

    async journey() {
      return (await currentJourney()).journey
    },

    async finishScene(stageId, ratings, now) {
      const scene = content.scenesByStage.get(stageId)
      if (!scene) throw new Error(`Pas de scène pour l'étape ${stageId}`)
      if (ratings.length !== scene.lines.length) {
        throw new Error(`Scène ${stageId} : ${ratings.length} notes pour ${scene.lines.length} répliques`)
      }
      const [states, records] = await Promise.all([repo.allStates(), repo.allStageProgress()])
      const view = journeyFrom(states, records).stages.find((s) => s.stage.id === stageId)
      if (view === undefined || view.state === 'locked' || view.state === 'soon') {
        throw new Error(`L'étape ${stageId} n'est pas ouverte`)
      }
      const passed = scenePassed(ratings)
      // Une étape déjà réussie le reste : rien à écrire.
      if (passed && view.state === 'open') {
        const record = records.find((r) => r.stageId === stageId)
        await repo.putStageProgress({ ...record, stageId, sceneDoneAt: now.toISOString() })
      }
      return passed
    },

    async finishChallenge(sessionId, challenge, score, now) {
      const key = recordKey(challenge)
      const previous = await repo.getChallengeRecord(key)
      const record = addScore(previous, key, score, now.toISOString())
      await repo.putChallengeRecord(record)
      const session = await repo.getSession(sessionId)
      // L'index passe après le défi : la session ne se reprend plus, le défi ne se rejoue pas.
      if (session) {
        await repo.putSession({
          ...session,
          challenge: { kind: challenge.kind, key, score },
          ...(session.steps && { index: session.steps.length }),
        })
      }
      return { score, best: record.best, previousBest: previous?.best, recent: recentScores(record) }
    },

    async placementPlan() {
      const { states, journey } = await currentJourney()
      const introduced = new Set(states.map((s) => s.itemId))
      // Le test ne porte que sur la saison 1 (saison 2 § 1).
      const candidates = journey.stages
        .filter((view) => view.state !== 'soon' && view.stage.season === 1)
        .map((view) => {
          const fresh = content.items.filter((item) => item.stageId === view.stage.id && !introduced.has(item.id))
          const tense = tenseOfStage(view.stage.order)
          return {
            stageId: view.stage.id,
            words: fresh.filter((item) => item.kind !== 'verb').map((item) => item.id),
            verbs: fresh.filter((item) => item.verb?.tense === tense).map((item) => item.id),
          }
        })
      return buildPlacement(candidates, random)
    },

    async finishPlacement(played, answers, now) {
      const { states, records, journey } = await currentJourney()
      const done = new Set(journey.stages.filter((view) => view.state === 'done').map((view) => view.stage.id))
      const order = journey.stages.filter((view) => view.state !== 'soon' && view.stage.season === 1).map((view) => view.stage.id)
      const result = placementResult(played, answers, order, done, (exercise) => DEFAULT_MS[exercise])
      const introduced = new Set(states.map((s) => s.itemId))
      for (const itemId of result.knownItemIds) {
        const item = content.itemsById.get(itemId)
        if (!item || introduced.has(itemId)) continue
        // Déjà connu : palier 2 (1 pour une conjugaison) et une première révision Good.
        await repo.putState({
          itemId,
          card: serializeCard(srs.review(srs.newCard(now), 3, now)),
          ladder: Math.min(2, maxLevelFor(item)) as LadderLevel,
          streakAtLevel: 0,
          introducedAt: now.toISOString(),
        })
      }
      for (const stageId of result.validatedStages) {
        const record = records.find((r) => r.stageId === stageId)
        await repo.putStageProgress({ ...record, stageId, validatedByPlacement: true })
      }
      await repo.addPlacementLog({ at: now.toISOString(), ...result })
      return result
    },

    async skipPlacement(now) {
      await repo.addPlacementLog({ at: now.toISOString(), stagesTested: [], knownItemIds: [], validatedStages: [] })
    },

    async carnet() {
      await sync()
      const states = new Map((await repo.allStates()).map((s) => [s.itemId, s]))
      const entries = content.items.filter((item) => item.stageId === CARNET_ID)
      const ordered = [...entries.filter((item) => item.source === 'user'), ...entries.filter((item) => item.source !== 'user')]
      return ordered.map((item) => {
        const state = states.get(item.id)
        const status: CarnetEntry['status'] = hidden.has(item.id)
          ? 'hidden'
          : state === undefined
            ? 'new'
            : isMastered(state, maxLevelFor(item), state.card.stability)
              ? 'mastered'
              : 'learning'
        return { item, mine: item.source === 'user', status }
      })
    },

    async addUserItem(input, now) {
      checkInput(input)
      const item = makeUserItem(input, `user:${newId()}`, now.toISOString())
      await repo.putUserItem(item)
      await resync()
      return item
    },

    async updateUserItem(id, input) {
      checkInput(input)
      await sync()
      const previous = content.itemsById.get(id)
      if (previous?.source !== 'user') throw new Error(`Mot de l'utilisateur inconnu : ${id}`)
      const item = makeUserItem({ level: previous.level, ...input }, id, (previous as UserItem).createdAt)
      await repo.putUserItem(item)
      await resync()
      return item
    },

    async deleteUserItem(id) {
      if (!id.startsWith('user:')) throw new Error(`Mot de l'utilisateur inconnu : ${id}`)
      await repo.deleteUserItem(id)
      await resync()
    },

    async setHidden(itemId, isHidden, now) {
      await sync()
      const item = content.itemsById.get(itemId)
      if (item?.stageId !== CARNET_ID || item.source === 'user') throw new Error(`Mot importé du carnet inconnu : ${itemId}`)
      if (isHidden) await repo.putHiddenItem({ itemId, hiddenAt: now.toISOString() })
      else await repo.deleteHiddenItem(itemId)
      await resync()
    },

    apiKey: () => repo.getApiKey(),

    async setApiKey(apiKey) {
      const key = apiKey.trim()
      if (key === '') throw new Error('La clé est vide.')
      await repo.putApiKey(key)
    },

    deleteApiKey: () => repo.deleteApiKey(),

    addAiSpend(usd, now) {
      // Les requêtes peuvent se croiser : les ajouts passent dans la file des réglages.
      return changeSettings((settings) => {
        const spend = settings.aiSpend ?? { usd: 0, since: now.toISOString() }
        return { ...settings, aiSpend: { ...spend, usd: spend.usd + usd } }
      })
    },

    async resetAiSpend(now) {
      await changeSettings((settings) => ({ ...settings, aiSpend: { usd: 0, since: now.toISOString() } }))
    },

    async missions() {
      const { journey, records } = await currentJourney()
      const doneAt = new Map(records.map((r) => [r.stageId, r.missionDoneAt]))
      return journey.stages.flatMap((view) => {
        const mission = content.missionsByStage.get(view.stage.id)
        if (!mission) return []
        return [{ mission, stage: view.stage, available: view.state === 'open' || view.state === 'done', doneAt: doneAt.get(view.stage.id) }]
      })
    },

    async conversationWords(stageId) {
      const { states, journey } = await currentJourney()
      const order = stageOrder.get(stageId)
      if (order === undefined) return []
      const { isOpen } = accessOf(journey)
      const candidates = states.flatMap((state) => {
        const item = content.itemsById.get(state.itemId)
        if (!item || item.kind === 'verb' || !isOpen(item)) return []
        const itemOrder = stageOrder.get(item.stageId)
        if (itemOrder === undefined) return [] // Mots du carnet : hors voyage, non transmis.
        return [{ id: item.id, stageOrder: itemOrder, mastered: isMastered(state, maxLevelFor(item), state.card.stability) }]
      })
      return pickWords(candidates, order).map((id) => {
        const item = content.itemsById.get(id)!
        return { id, es: item.es, fr: item.fr }
      })
    },

    async finishConversation(stageId, outcome, now) {
      if (!content.missionsByStage.has(stageId)) throw new Error(`Pas de mission pour l'étape ${stageId}`)
      for (const [itemId, rating] of conversationRatings(outcome.offered, outcome.used, outcome.missed)) {
        const state = await repo.getState(itemId)
        if (!state) continue
        // Révision FSRS seulement : la conversation ne fait ni monter ni descendre les paliers.
        await repo.putState({ ...state, card: serializeCard(srs.review(deserializeCard(state.card), rating, now)) })
      }
      if (outcome.succeeded) {
        const record = (await repo.allStageProgress()).find((r) => r.stageId === stageId)
        if (!record?.missionDoneAt) await repo.putStageProgress({ ...record, stageId, missionDoneAt: now.toISOString() })
      }
    },
  }
}
