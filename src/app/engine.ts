import type { Content, Item, Person } from '../content/types'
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
import { dayStreak, localDay } from '../progression/streak'
import { unlockedTenses } from '../progression/tenses'
import { budgetFor, composeSession, DEFAULT_TARGET_MIN, type ReviewCandidate, type SessionStep } from '../session/compose'
import { pickPerson, updatePersonErrors } from '../session/person'
import { sessionPolicy, type FinishedSession } from '../session/policy'
import { weakTags } from '../session/weak'
import { deduceRating, DEFAULT_MS, referenceMs } from '../srs/rating'
import { deserializeCard, serializeCard, type Srs } from '../srs/scheduler'
import { createBackup, type Backup } from '../storage/backup'
import type { ItemStateRow, SessionLogRow, StageProgressRow, TargetMin, TtsRate } from '../storage/db'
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
}

export interface HomeStats {
  due: number
  newAvailable: number
  introduced: number
  mastered: number
  streak: number
  /** Une session commencée aujourd'hui peut être reprise. */
  resumable: boolean
  /** Rappel de sauvegarde : jamais faite, ou plus de 7 jours (spec § 12). */
  backupDue: boolean
  targetMin: TargetMin
  /** Étape en cours du voyage (spec § 6). */
  stage: StageView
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
}

/** Réglages modifiables depuis l'écran des réglages. */
export type SettingsPatch = Partial<Pick<Settings, 'targetMin' | 'voice' | 'audio' | 'ttsRate'>>

export const DEFAULT_TTS_RATE: TtsRate = 0.9

export interface Engine {
  readonly content: Content
  homeStats(now: Date): Promise<HomeStats>
  /** Reprend la session du jour si elle n'est pas finie, sinon en compose une nouvelle. */
  startSession(now: Date): Promise<StartedSession>
  saveProgress(sessionId: string, steps: SessionStep[], index: number): Promise<void>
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

export function createEngine({ content, repo, srs, newId = () => crypto.randomUUID(), random = Math.random }: EngineDeps): Engine {
  /** Items de chaque étape qui comptent pour sa scène (les conjugaisons suivent leur propre logique). */
  const stageInputs = content.stages.map((stage) => ({
    stage,
    itemIds: content.items.filter((item) => item.stageId === stage.id && item.kind !== 'verb').map((item) => item.id),
    hasScene: content.scenesByStage.has(stage.id),
  }))

  function journeyFrom(states: ItemStateRow[], records: StageProgressRow[]): Journey {
    const ladders = new Map(states.map((s) => [s.itemId, s.ladder]))
    return journeyOf(stageInputs, (itemId) => ladders.get(itemId), records)
  }

  async function currentJourney(): Promise<{ states: ItemStateRow[]; journey: Journey }> {
    const [states, records] = await Promise.all([repo.allStates(), repo.allStageProgress()])
    return { states, journey: journeyFrom(states, records) }
  }

  /**
   * Ce qui peut être proposé : les items des étapes débloquées, et les conjugaisons des temps
   * qu'elles ont introduits (spec § 5.7). Les nouveautés viennent d'abord de l'étape en cours,
   * puis des autres étapes débloquées, dans l'ordre du voyage (spec § 5.3, étape 3).
   */
  function accessOf(journey: Journey) {
    const unlocked = new Set(journey.unlocked)
    const tenses = unlockedTenses(unlocked)
    const isOpen = (item: Item) => unlocked.has(item.stageId) && (item.verb === undefined || tenses.has(item.verb.tense))
    const introducible = (introduced: Set<string>) => {
      const fresh = content.items.filter((item) => isOpen(item) && !introduced.has(item.id))
      const current = journey.current.stage.id
      return [...fresh.filter((item) => item.stageId === current), ...fresh.filter((item) => item.stageId !== current)]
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

  async function getSettings(): Promise<Settings> {
    const row = await repo.getSettings()
    return {
      targetMin: row?.targetMin ?? DEFAULT_TARGET_MIN,
      voice: row?.voice ?? true,
      audio: row?.audio ?? true,
      ttsRate: row?.ttsRate ?? DEFAULT_TTS_RATE,
      lastBackupAt: row?.lastBackupAt,
    }
  }

  async function saveSettings(settings: Settings): Promise<void> {
    await repo.putSettings({ id: 'settings', ...settings })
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
    content,

    async homeStats(now) {
      await closeStaleSessions(now)
      const [{ states, journey }, sessions, settings] = await Promise.all([currentJourney(), repo.allSessions(), getSettings()])
      const { introducible, isOpenState } = accessOf(journey)
      const introduced = new Set(states.map((s) => s.itemId))
      // Seuls les items ouverts comptent : un état verrouillé (temps, étape) n'est jamais proposé en session.
      const open = states.filter(isOpenState)
      const mastered = open.filter((s) => isMastered(s, maxLevelFor(content.itemsById.get(s.itemId)!), s.card.stability))
      const lastBackup = settings.lastBackupAt ? new Date(settings.lastBackupAt).getTime() : undefined
      return {
        due: open.filter((s) => new Date(s.card.dueAt).getTime() <= now.getTime()).length,
        newAvailable: introducible(introduced).length,
        introduced: introduced.size,
        mastered: mastered.length,
        streak: dayStreak(activeDays(sessions), localDay(now)),
        resumable: sessions.some((s) => isOpenToday(s, now)),
        backupDue: sessions.some(isFinished) && (lastBackup === undefined || now.getTime() - lastBackup > BACKUP_REMINDER_MS),
        targetMin: settings.targetMin,
        stage: journey.current,
      }
    },

    async startSession(now) {
      await closeStaleSessions(now)
      const sessions = await repo.allSessions()
      const open = sessions.find((s) => isOpenToday(s, now))
      if (open) {
        return { sessionId: open.id, steps: open.steps!, index: open.index ?? 0, nudgeHint: open.mode === 'light' || open.ramp === true }
      }

      const finished: FinishedSession[] = sessions
        .filter(isFinished)
        .map((s) => ({ success: s.success, reviewSuccess: s.reviewSuccess, reviewCount: s.reviewCount ?? 0 }))
      const policy = sessionPolicy(finished)
      const { targetMin } = await getSettings()
      const { states, journey } = await currentJourney()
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

      const durations = await referenceDurations()
      const composed = composeSession({
        now,
        budgetMs: budgetFor(targetMin),
        reviews,
        newItemIds: introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id),
        newPerSession: policy.newPerSession,
        recallExerciseOf: (itemId) => exerciseFor(content.itemsById.get(itemId)!, 1),
        weakExtras,
        durationOf: (exercise) => durations.get(exercise) ?? DEFAULT_MS[exercise],
      })
      const { newCount } = composed
      // Chaque conjugaison porte sa personne, tirée maintenant : une session reprise la retrouve.
      const steps = composed.steps.map((step) =>
        step.kind === 'exercise' && step.exercise === 'conjugation'
          ? { ...step, person: pickPerson(personErrors.get(step.itemId), random) }
          : step,
      )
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
      })
      return { sessionId, steps, index: 0, nudgeHint: policy.nudgeHint }
    },

    async saveProgress(sessionId, steps, index) {
      const session = await repo.getSession(sessionId)
      if (!session) throw new Error(`Session inconnue : ${sessionId}`)
      await repo.putSession({ ...session, steps, index })
    },

    async discover(itemId, now) {
      if (await repo.getState(itemId)) return
      await repo.putState({
        itemId,
        card: serializeCard(srs.newCard(now)),
        ladder: 1,
        streakAtLevel: 0,
        introducedAt: now.toISOString(),
      })
    },

    async answer(input, now) {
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
      }
    },

    getSettings,

    async updateSettings(patch) {
      await saveSettings({ ...(await getSettings()), ...patch })
    },

    async exportBackup(now) {
      await saveSettings({ ...(await getSettings()), lastBackupAt: now.toISOString() })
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
      })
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
  }
}
