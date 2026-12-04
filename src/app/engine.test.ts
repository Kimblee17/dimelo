import { describe, expect, it } from 'vitest'
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import type { ScoredChallenge } from '../challenges/rotation'
import { maxLevelFor, type LadderLevel } from '../ladder/ladder'
import type { PlacementAnswer, PlacementStage } from '../placement/placement'
import type { SessionStep } from '../session/compose'
import type { Repo } from '../storage/repo'
import { createRepo } from '../storage/repo'
import { createEngine, type AnswerInput, type Engine } from './engine'

let counter = 0
const t0 = new Date('2026-12-01T09:00:00Z')
const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000)
const days = (n: number) => n * 86_400

async function setup(random?: () => number) {
  const repo = createRepo(openDb(`test-engine-${Date.now()}-${counter++}`))
  let ids = 0
  const engine = createEngine({ content: loadContent(), repo, srs: await createSrs(), newId: () => `session-${ids++}`, random })
  return { engine, repo }
}

const answer = (overrides: Partial<AnswerInput>): AnswerInput => ({
  sessionId: 'hors-session',
  itemId: 'madrid:el-billete',
  exercise: 'word',
  outcome: 'exact',
  ms: 5000,
  hint: 0,
  input: 'keyboard',
  ...overrides,
})

/** Joue et termine une session d'une seule réponse, juste (`ok`) ou ratée. */
async function playSession(engine: Engine, when: Date, ok: boolean) {
  const { sessionId } = await engine.startSession(when)
  await engine.discover('madrid:hola', when)
  await engine.answer(answer({ sessionId, itemId: 'madrid:hola', outcome: ok ? 'exact' : 'wrong' }), when)
  return engine.finishSession(sessionId, when)
}

describe('engine — M1', () => {
  it('une découverte crée un état au palier 1, sans doublon', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:el-billete', t0)
    await engine.discover('madrid:el-billete', at(5))
    const state = await repo.getState('madrid:el-billete')
    expect(state?.ladder).toBe(1)
    expect(state?.introducedAt).toBe(t0.toISOString())
  })

  it('note la réponse, met à jour la carte et le palier, journalise', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ ms: 5000 }), at(10))).toBe(3)
    expect(await engine.answer(answer({ ms: 2000 }), at(60))).toBe(4)
    const state = await repo.getState('madrid:el-billete')
    expect(state?.ladder).toBe(2)
    expect(new Date(state!.card.dueAt).getTime()).toBeGreaterThan(at(60).getTime())
    expect(await repo.reviewsOfSession('hors-session')).toHaveLength(2)
  })

  it('une mauvaise réponse vaut Again', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ outcome: 'wrong' }), at(10))).toBe(1)
  })

  it('la session suivante propose les items découverts en révision', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:hola', t0)
    await engine.answer(answer({ itemId: 'madrid:hola', outcome: 'wrong' }), at(10))
    const { steps } = await engine.startSession(at(3600))
    expect(steps[0]).toEqual({ kind: 'exercise', itemId: 'madrid:hola', exercise: 'word', isNew: false })
  })
})

describe('engine — politique de session', () => {
  it('première session : rampe, 4 découvertes, étapes enregistrées pour la reprise', async () => {
    const { engine, repo } = await setup()
    const started = await engine.startSession(t0)
    expect(started).toMatchObject({ sessionId: 'session-0', index: 0, nudgeHint: true })
    expect(started.steps.filter((s) => s.kind === 'discover')).toHaveLength(4)
    expect(await repo.getSession('session-0')).toMatchObject({ mode: 'ramp', ramp: true, index: 0, planned: 8, steps: started.steps })
  })

  it('rampe : les seuils de rapidité partent des durées par défaut majorées de 50 %', async () => {
    const { engine } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:el-billete', t0)
    // Référence 12 s au lieu de 8 s : 7 s est rapide (Easy), 13 s reste juste (Good).
    expect(await engine.answer(answer({ sessionId, ms: 7000 }), at(10))).toBe(4)
    expect(await engine.answer(answer({ sessionId, ms: 13_000 }), at(20))).toBe(3)
    // Hors rampe, 7 s vaut Good (référence 8 s).
    expect(await engine.answer(answer({ ms: 7000 }), at(30))).toBe(3)
  })

  it('après une session sous 70 % : session allégée, 2 découvertes', async () => {
    const { engine, repo } = await setup()
    await playSession(engine, t0, false)
    const { sessionId, steps, nudgeHint } = await engine.startSession(at(60))
    expect(steps.filter((s) => s.kind === 'discover')).toHaveLength(2)
    expect(nudgeHint).toBe(true)
    expect((await repo.getSession(sessionId))?.mode).toBe('light')
  })

  it('un item interrogé sous son palier ne progresse pas', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:el-billete', t0)
    await engine.answer(answer({ ms: 5000 }), at(10))
    await engine.answer(answer({ ms: 5000 }), at(20))
    expect((await repo.getState('madrid:el-billete'))?.ladder).toBe(2)
    // Au palier 2, une réponse juste à l'exercice « mot » ne fait pas avancer la série.
    await engine.answer(answer({ ms: 5000 }), at(30))
    expect(await repo.getState('madrid:el-billete')).toMatchObject({ ladder: 2, streakAtLevel: 0 })
  })

  it('points faibles : un item d’un thème raté revient même s’il n’est pas dû', async () => {
    /** « la reserva » (thème hotel), réussie vite : elle n'est pas due avant plusieurs jours. */
    async function sessionAfter(llaveOutcome: 'wrong' | 'exact') {
      const { engine } = await setup()
      await engine.discover('madrid:la-llave', t0)
      await engine.discover('madrid:la-reserva', t0)
      for (let i = 0; i < 10; i++) await engine.answer(answer({ itemId: 'madrid:la-llave', outcome: llaveOutcome }), at(i))
      await engine.answer(answer({ itemId: 'madrid:la-reserva', ms: 1000 }), at(20))
      return (await engine.startSession(at(days(1) + 3600))).steps
    }
    // Thème hotel faible (10 réponses ratées sur 11) : « la reserva » est ajoutée.
    expect((await sessionAfter('wrong')).some((s) => s.kind !== 'challenge' && s.itemId === 'madrid:la-reserva')).toBe(true)
    // Thème hotel réussi : elle n'est pas proposée.
    expect((await sessionAfter('exact')).some((s) => s.kind !== 'challenge' && s.itemId === 'madrid:la-reserva')).toBe(false)
  })
})

describe('engine — reprise de session', () => {
  it('le même jour, la session commencée reprend là où elle s’était arrêtée', async () => {
    const { engine } = await setup()
    const first = await engine.startSession(t0)
    await engine.saveProgress(first.sessionId, first.steps, 3)
    expect((await engine.homeStats(at(60))).resumable).toBe(true)
    expect(await engine.startSession(at(60))).toEqual({ ...first, index: 3 })
  })

  it('le lendemain, la session non finie est close telle quelle', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:hola', at(1))
    await engine.answer(answer({ sessionId, itemId: 'madrid:hola' }), at(10))
    expect((await engine.startSession(at(days(1)))).sessionId).toBe('session-1')
    expect(await repo.getSession(sessionId)).toMatchObject({ endedAt: at(10).toISOString(), done: 1, newCount: 1 })
  })

  it('une session parcourue jusqu’au bout mais non terminée ne se reprend pas', async () => {
    const { engine } = await setup()
    const first = await engine.startSession(t0)
    await engine.saveProgress(first.sessionId, first.steps, first.steps.length)
    expect((await engine.homeStats(at(60))).resumable).toBe(false)
    expect((await engine.startSession(at(60))).sessionId).toBe('session-1')
  })
})

describe('engine — bilan et accueil', () => {
  it('bilan de fin de session : mots réussis et à revoir, temps, demain, série', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:hola', at(1))
    await engine.discover('madrid:gracias', at(2))
    await engine.answer(answer({ sessionId, itemId: 'madrid:hola', ms: 5000 }), at(10))
    await engine.answer(answer({ sessionId, itemId: 'madrid:gracias', ms: 5000 }), at(20))
    await engine.answer(answer({ sessionId, itemId: 'madrid:gracias', outcome: 'wrong', ms: 3000 }), at(30))
    const summary = await engine.finishSession(sessionId, at(120))
    expect(summary).toEqual({
      done: 3,
      correct: 2,
      successRate: 2 / 3,
      newCount: 2,
      activeMs: 13_000 + 2 * 8_000,
      succeeded: [{ itemId: 'madrid:hola', es: 'hola', fr: 'salut / bonjour' }],
      toReview: [{ itemId: 'madrid:gracias', es: 'gracias', fr: 'merci' }],
      // « gracias », raté, revient vite ; « hola », noté Easy, dans plusieurs jours.
      dueTomorrow: 1,
      streak: 1,
      // Aucun mot n'atteint encore le palier « bien installé » en une session : la barre ne bouge pas.
      stage: { city: 'Madrid', order: 1, itemCount: expect.any(Number), readyAfter: 0, readyBefore: 0, sceneAvailable: false },
    })
    expect((await repo.getSession(sessionId))?.endedAt).toBe(at(120).toISOString())
  })

  it('bilan : la progression de l’étape part de celle du début de session', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    // Le début de session est mémorisé ; on le simule plus bas pour vérifier qu'il est bien relu.
    const session = (await repo.getSession(sessionId))!
    expect(session.stageAtStart).toEqual({ stageId: 'madrid', ready: 0 })
    await repo.putSession({ ...session, stageAtStart: { stageId: 'madrid', ready: 3 } })
    await engine.discover('madrid:hola', at(1))
    await engine.answer(answer({ sessionId, itemId: 'madrid:hola' }), at(10))
    expect((await engine.finishSession(sessionId, at(60))).stage).toMatchObject({ readyBefore: 3, readyAfter: 0 })
  })

  it('bilan : sans début mémorisé sur la même étape, pas de point de départ', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    const session = (await repo.getSession(sessionId))!
    await repo.putSession({ ...session, stageAtStart: { stageId: 'toledo', ready: 3 } })
    await engine.discover('madrid:hola', at(1))
    await engine.answer(answer({ sessionId, itemId: 'madrid:hola' }), at(10))
    expect((await engine.finishSession(sessionId, at(60))).stage.readyBefore).toBeUndefined()
  })

  it('statistiques de l’accueil', async () => {
    const { engine } = await setup()
    // Seule Madrid est ouverte au départ, et seul le présent y est introduit ; s'y ajoutent les mots A1 du carnet.
    const total =
      engine.content.items.filter((i) => i.stageId === 'madrid' && (!i.verb || i.verb.tense === 'presente')).length +
      engine.content.items.filter((i) => i.stageId === 'carnet' && i.level === 'A1').length
    expect(await engine.homeStats(t0)).toEqual({
      due: 0,
      newAvailable: total,
      introduced: 0,
      mastered: 0,
      streak: 0,
      week: [false, false, false, false, false, false, false],
      resumable: false,
      backupDue: false,
      targetMin: 12,
      stage: expect.objectContaining({ state: 'open', stage: expect.objectContaining({ id: 'madrid' }) }),
      journeyDone: false,
      placementOffered: true,
      levels: { A1: { ratio: 0, reached: false }, A2: { ratio: 0, reached: false }, B1: { ratio: 0, reached: false } },
      season2Open: false,
      season2Announce: false,
    })
    await engine.discover('madrid:hola', t0)
    expect(await engine.homeStats(t0)).toMatchObject({ due: 1, newAvailable: total - 1, introduced: 1 })
    // Une session terminée le mardi 1er décembre 2026 coche le deuxième jour de la semaine.
    await playSession(engine, t0, true)
    expect((await engine.homeStats(t0)).week).toEqual([false, true, false, false, false, false, false])
  })

  it('série de jours : deux jours de suite, puis un jour manqué', async () => {
    const { engine } = await setup()
    await playSession(engine, t0, true)
    await playSession(engine, at(days(1)), true)
    expect((await engine.homeStats(at(days(1) + 60))).streak).toBe(2)
    expect((await engine.homeStats(at(days(3)))).streak).toBe(0)
  })
})

describe('engine — réglages et sauvegarde', () => {
  it('réglages par défaut : 12 min, voix et audio activés, vitesse normale', async () => {
    const { engine } = await setup()
    expect(await engine.getSettings()).toEqual({ targetMin: 12, voice: true, audio: true, ttsRate: 0.9, lastBackupAt: undefined, aiModel: 'opus', aiSpend: undefined })
  })

  it('les réglages vocaux sont enregistrés sans toucher aux autres', async () => {
    const { engine, repo } = await setup()
    await engine.updateSettings({ targetMin: 10 })
    await engine.updateSettings({ voice: false, ttsRate: 0.7 })
    await engine.updateSettings({ audio: false })
    expect(await engine.getSettings()).toMatchObject({ targetMin: 10, voice: false, audio: false, ttsRate: 0.7 })
    expect(await repo.getSettings()).toMatchObject({ id: 'settings', voice: false, audio: false, ttsRate: 0.7 })
  })

  it('une réponse dictée est enregistrée comme telle', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:el-billete', t0)
    await engine.answer(answer({ input: 'voice' }), at(10))
    expect((await repo.recentReviews(10)).map((r) => r.input)).toEqual(['voice'])
  })

  it('la durée cible est enregistrée et sert aux sessions suivantes', async () => {
    const { engine, repo } = await setup()
    await engine.updateSettings({ targetMin: 15 })
    expect((await engine.homeStats(t0)).targetMin).toBe(15)
    const { sessionId } = await engine.startSession(t0)
    expect((await repo.getSession(sessionId))?.targetMin).toBe(15)
  })

  it('rappel de sauvegarde : après une première session, puis 7 jours après l’export', async () => {
    const { engine } = await setup()
    await playSession(engine, t0, true)
    expect((await engine.homeStats(at(60))).backupDue).toBe(true)
    await engine.exportBackup(at(60))
    expect((await engine.homeStats(at(120))).backupDue).toBe(false)
    expect((await engine.homeStats(at(days(8)))).backupDue).toBe(true)
  })

  it('export puis import dans une autre installation', async () => {
    const source = await setup()
    await playSession(source.engine, t0, true)
    const backup = await source.engine.exportBackup(at(60))
    expect(backup.settings?.lastBackupAt).toBe(at(60).toISOString())
    const target = await setup()
    await target.engine.importBackup(backup)
    expect(await target.repo.getState('madrid:hola')).toEqual(await source.repo.getState('madrid:hola'))
    expect((await target.engine.homeStats(at(120))).introduced).toBe(1)
  })
})

describe('engine — conjugaison (M4)', () => {
  it('seuls les temps débloqués sont proposés : le présent, avec Madrid', async () => {
    const { engine } = await setup()
    const open =
      engine.content.items.filter((i) => i.stageId === 'madrid' && (!i.verb || i.verb.tense === 'presente')).length +
      engine.content.items.filter((i) => i.stageId === 'carnet' && i.level === 'A1').length
    expect((await engine.homeStats(t0)).newAvailable).toBe(open)
    expect(engine.content.itemsById.has('verb:ser:perfecto')).toBe(true)
  })

  it('une conjugaison due est interrogée en conjugaison, avec une personne tirée et enregistrée dans l’étape', async () => {
    const { engine } = await setup(() => 0.5)
    await engine.discover('verb:tener:presente', t0)
    const { steps } = await engine.startSession(at(days(3)))
    const step = steps.find((s) => s.kind !== 'challenge' && s.itemId === 'verb:tener:presente')
    expect(step).toMatchObject({ kind: 'exercise', exercise: 'conjugation', person: 3 })
  })

  it('une conjugaison ratée compte une erreur pour sa personne, une réussie en retire une', async () => {
    const { engine, repo } = await setup()
    await engine.discover('verb:tener:presente', t0)
    const conjugation = { itemId: 'verb:tener:presente', exercise: 'conjugation' as const, person: 2 as const }
    await engine.answer(answer({ ...conjugation, outcome: 'wrong' }), at(10))
    expect((await repo.getState('verb:tener:presente'))?.personErrors).toEqual([0, 0, 1, 0, 0, 0])
    await engine.answer(answer({ ...conjugation, outcome: 'exact', ms: 3000 }), at(20))
    expect((await repo.getState('verb:tener:presente'))?.personErrors).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('un item verbe reste au palier 1 (pas d’autre exercice que la conjugaison)', async () => {
    const { engine, repo } = await setup()
    await engine.discover('verb:ser:presente', t0)
    for (const seconds of [10, 20, 30]) {
      await engine.answer(answer({ itemId: 'verb:ser:presente', exercise: 'conjugation', person: 0, ms: 3000 }), at(seconds))
    }
    expect((await repo.getState('verb:ser:presente'))?.ladder).toBe(1)
  })
})

describe('engine — accueil et temps verrouillés (M4)', () => {
  it('une conjugaison d’un temps verrouillé ne compte ni dans les révisions dues ni dans les maîtrisés', async () => {
    const { engine } = await setup()
    await engine.discover('verb:ser:perfecto', t0)
    const stats = await engine.homeStats(at(days(30)))
    expect(stats.due).toBe(0)
    expect(stats.mastered).toBe(0)
    expect(stats.introduced).toBe(1)
  })

  it('le bilan ne compte pas une conjugaison d’un temps verrouillé dans « à réviser demain »', async () => {
    const { engine } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:hola', at(1))
    await engine.discover('verb:ser:perfecto', at(2))
    const summary = await engine.finishSession(sessionId, at(60))
    expect(summary.dueTomorrow).toBe(1)
  })
})

describe('engine — voyage (M5a)', () => {
  it('au départ : Madrid en cours, Tolède verrouillée, aucune nouveauté de Tolède', async () => {
    const { engine } = await setup()
    const journey = await engine.journey()
    expect(journey.current.stage.id).toBe('madrid')
    expect(journey.stages.find((s) => s.stage.id === 'toledo')?.state).toBe('locked')
    const { steps } = await engine.startSession(t0)
    expect(steps.some((s) => s.kind !== 'challenge' && s.itemId.startsWith('toledo:'))).toBe(false)
  })

  it('la scène de Madrid devient disponible à 70 % des items au palier 2', async () => {
    const { engine, repo } = await setup()
    const madrid = engine.content.items.filter((i) => i.stageId === 'madrid' && i.kind !== 'verb')
    const needed = Math.ceil(madrid.length * 0.7)
    for (const item of madrid.slice(0, needed - 1)) {
      await engine.discover(item.id, t0)
      await repo.putState({ ...(await repo.getState(item.id))!, ladder: 2 })
    }
    expect((await engine.journey()).current.sceneAvailable).toBe(false)
    await engine.discover(madrid[needed - 1].id, t0)
    await repo.putState({ ...(await repo.getState(madrid[needed - 1].id))!, ladder: 2 })
    expect((await engine.journey()).current.sceneAvailable).toBe(true)
  })

  it('scène ratée deux fois sur quatre : rien ne change ; réussie : Tolède s’ouvre et passe en premier', async () => {
    const { engine } = await setup()
    expect(await engine.finishScene('madrid', [1, 1, 3, 3], t0)).toBe(false)
    expect((await engine.journey()).current.stage.id).toBe('madrid')

    expect(await engine.finishScene('madrid', [3, 1, 2, 3], at(60))).toBe(true)
    const journey = await engine.journey()
    expect(journey.stages[0]).toMatchObject({ state: 'done', sceneDoneAt: at(60).toISOString() })
    expect(journey.current.stage.id).toBe('toledo')
    expect(journey.unlocked).toEqual(['madrid', 'toledo'])
    const { steps } = await engine.startSession(at(120))
    expect(steps.find((s) => s.kind === 'discover')?.itemId).toBe('toledo:la-familia')
  })

  it('une deuxième réussite garde la date de la première ; une étape sans scène est refusée', async () => {
    const { engine } = await setup()
    await engine.finishScene('madrid', [3, 3, 3, 3], at(60))
    await engine.finishScene('madrid', [3, 3, 3, 3], at(600))
    expect((await engine.journey()).stages[0].sceneDoneAt).toBe(at(60).toISOString())
    await expect(engine.finishScene('valencia', [3, 3], t0)).rejects.toThrow()
  })

  it('une scène ne s’enregistre que pour une étape ouverte, avec une note par réplique', async () => {
    const { engine } = await setup()
    await expect(engine.finishScene('toledo', [3, 3, 3, 3], t0)).rejects.toThrow()
    expect((await engine.journey()).stages.find((s) => s.stage.id === 'toledo')?.state).toBe('locked')
    await expect(engine.finishScene('madrid', [], t0)).rejects.toThrow()
    expect((await engine.journey()).current.stage.id).toBe('madrid')
  })

  it('l’étape réussie voyage avec la sauvegarde', async () => {
    const source = await setup()
    await source.engine.finishScene('madrid', [3, 3, 3, 3], at(60))
    const backup = await source.engine.exportBackup(at(120))
    const target = await setup()
    await target.engine.importBackup(backup)
    expect((await target.engine.journey()).current.stage.id).toBe('toledo')
  })
})

describe('engine — défis (M5b)', () => {
  /** Introduit des items et les place au palier voulu. */
  async function reach(engine: Engine, repo: Repo, itemIds: string[], ladder: LadderLevel) {
    for (const id of itemIds) {
      await engine.discover(id, t0)
      await repo.putState({ ...(await repo.getState(id))!, ladder })
    }
  }
  const challengeOf = (steps: SessionStep[]) => {
    const last = steps.at(-1)
    return last?.kind === 'challenge' ? last.challenge : undefined
  }
  const VERBS = ['ser', 'estar', 'tener', 'hacer', 'salir'].map((verb) => `verb:${verb}:presente`)

  it('débutant : aucun défi accessible, pas d’étape de défi', async () => {
    const { engine } = await setup()
    const { steps } = await engine.startSession(t0)
    expect(steps.some((s) => s.kind === 'challenge')).toBe(false)
  })

  it('scène de l’étape disponible : elle devient le défi du jour, en dernier', async () => {
    const { engine, repo } = await setup()
    const madrid = engine.content.items.filter((i) => i.stageId === 'madrid' && i.kind !== 'verb')
    await reach(engine, repo, madrid.slice(0, Math.ceil(madrid.length * 0.7)).map((i) => i.id), 2)
    const { steps } = await engine.startSession(at(days(1)))
    expect(challengeOf(steps)).toEqual({ kind: 'scene', stageId: 'madrid' })
    expect(steps.filter((s) => s.kind === 'challenge')).toHaveLength(1)
  })

  it('rotation : rafale, puis conjugaison, puis scène express ; chaque défi tient compte des acquis', async () => {
    const { engine, repo } = await setup(() => 0.3)
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    // Mots ouverts du thème : ceux de la saison 1 et les A1 du carnet (ses A2 attendent Santiago).
    const season1 = new Set(engine.content.stages.filter((s) => s.season === 1).map((s) => s.id))
    const famille = engine.content.items
      .filter((i) => i.kind === 'word' && i.tags.includes('famille') && (season1.has(i.stageId) || (i.stageId === 'carnet' && i.level === 'A1')))
      .map((i) => i.id)
    await reach(engine, repo, famille.slice(0, 10), 2)
    await reach(engine, repo, VERBS, 1)

    const first = await engine.startSession(at(days(1)))
    const burst = challengeOf(first.steps)
    expect(burst).toMatchObject({ kind: 'burst', tag: 'famille', known: famille.slice(0, 10) })
    expect(burst?.kind === 'burst' && burst.itemIds).toEqual(famille)
    await engine.finishChallenge(first.sessionId, burst as ScoredChallenge, 7, at(days(1) + 600))
    await engine.finishSession(first.sessionId, at(days(1) + 600))

    const second = await engine.startSession(at(days(1) + 3600))
    const conjugation = challengeOf(second.steps)
    expect(conjugation?.kind).toBe('conjugation')
    const forms = conjugation?.kind === 'conjugation' ? conjugation.forms : []
    expect(forms).toHaveLength(10)
    expect(new Set(forms.map((f) => f.itemId))).toEqual(new Set(VERBS))
    await engine.finishChallenge(second.sessionId, conjugation as ScoredChallenge, 120, at(days(1) + 4000))
    await engine.finishSession(second.sessionId, at(days(1) + 4000))

    const third = await engine.startSession(at(days(1) + 7200))
    expect(challengeOf(third.steps)).toEqual({ kind: 'express', stageId: 'madrid' })
  })

  it('rotation : un défi passé sans être joué compte comme vu, le suivant change', async () => {
    const { engine, repo } = await setup(() => 0.3)
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    // Mots ouverts du thème : ceux de la saison 1 et les A1 du carnet (ses A2 attendent Santiago).
    const season1 = new Set(engine.content.stages.filter((s) => s.season === 1).map((s) => s.id))
    const famille = engine.content.items
      .filter((i) => i.kind === 'word' && i.tags.includes('famille') && (season1.has(i.stageId) || (i.stageId === 'carnet' && i.level === 'A1')))
      .map((i) => i.id)
    await reach(engine, repo, famille.slice(0, 10), 2)
    await reach(engine, repo, VERBS, 1)

    const first = await engine.startSession(at(days(1)))
    expect(challengeOf(first.steps)?.kind).toBe('burst')
    await engine.finishSession(first.sessionId, at(days(1) + 600))

    const second = await engine.startSession(at(days(1) + 3600))
    expect(challengeOf(second.steps)?.kind).toBe('conjugation')
  })

  it('un défi joué ne se rejoue pas à la reprise', async () => {
    const { engine } = await setup()
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    const first = await engine.startSession(at(60))
    const express = challengeOf(first.steps)
    expect(express).toEqual({ kind: 'express', stageId: 'madrid' })
    await engine.saveProgress(first.sessionId, first.steps, first.steps.length - 1)
    await engine.finishChallenge(first.sessionId, express as ScoredChallenge, 20, at(120))
    expect((await engine.homeStats(at(180))).resumable).toBe(false)
    expect((await engine.startSession(at(180))).sessionId).not.toBe(first.sessionId)
  })

  it('rien de dû ni de nouveau : pas de session réduite au seul défi', async () => {
    const { engine, repo } = await setup()
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    const later = at(days(30)).toISOString()
    for (const item of engine.content.items) {
      await engine.discover(item.id, t0)
      const state = (await repo.getState(item.id))!
      await repo.putState({ ...state, card: { ...state.card, dueAt: later } })
    }
    const { steps } = await engine.startSession(at(60))
    expect(steps.some((s) => s.kind === 'challenge')).toBe(false)
  })

  it('défi prévu inaccessible : on passe au suivant ; scène express seule accessible', async () => {
    const { engine } = await setup()
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    const { steps } = await engine.startSession(at(60))
    expect(challengeOf(steps)).toEqual({ kind: 'express', stageId: 'madrid' })
  })

  it('score : record, tendance et défi de la session, repris par le bilan', async () => {
    const { engine } = await setup()
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    const express: ScoredChallenge = { kind: 'express', stageId: 'madrid' }

    const first = await engine.startSession(at(60))
    expect(await engine.finishChallenge(first.sessionId, express, 25, at(120))).toEqual({ score: 25, best: 25, recent: [25] })
    await engine.finishSession(first.sessionId, at(120))

    const second = await engine.startSession(at(3600))
    expect(await engine.finishChallenge(second.sessionId, express, 18, at(3700))).toEqual({
      score: 18,
      best: 25,
      previousBest: 25,
      recent: [25, 18],
    })
    const summary = await engine.finishSession(second.sessionId, at(3700))
    expect(summary.challenge).toEqual({ kind: 'express', label: 'Scène express · Llegada al hotel', score: 18 })
  })

  it('les records voyagent avec la sauvegarde', async () => {
    const source = await setup()
    await source.engine.finishChallenge('s', { kind: 'conjugation', forms: [] }, 90, t0)
    const target = await setup()
    await target.engine.importBackup(await source.engine.exportBackup(at(60)))
    expect(await target.repo.getChallengeRecord('conjugation')).toMatchObject({ best: 90 })
  })

  it('session en retard : les dernières révisions sont retirées pour préserver le défi', async () => {
    const { engine, repo } = await setup()
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    const words = engine.content.items.filter((i) => i.stageId === 'madrid' && i.kind === 'word').slice(0, 30)
    await reach(engine, repo, words.map((i) => i.id), 1)
    const { sessionId, steps } = await engine.startSession(at(days(3)))
    expect(steps.at(-1)?.kind).toBe('challenge')

    // Dans les temps : rien ne change.
    const first = steps[0]
    if (first.kind !== 'exercise') throw new Error('révision attendue')
    await engine.answer(answer({ sessionId, itemId: first.itemId, exercise: first.exercise, ms: 5000 }), at(days(3) + 10))
    expect(await engine.saveProgress(sessionId, steps, 1)).toEqual(steps)

    // Très en retard : des révisions disparaissent, le défi reste en dernier.
    const second = steps[1]
    if (second.kind !== 'exercise') throw new Error('révision attendue')
    await engine.answer(answer({ sessionId, itemId: second.itemId, exercise: second.exercise, ms: 120_000 }), at(days(3) + 200))
    const kept = await engine.saveProgress(sessionId, steps, 2)
    expect(kept.length).toBeLessThan(steps.length)
    expect(kept.slice(0, 2)).toEqual(steps.slice(0, 2))
    expect(kept.at(-1)?.kind).toBe('challenge')
    expect((await repo.getSession(sessionId))?.steps).toEqual(kept)
  })
})

describe('engine — test de positionnement et jauge (M5c)', () => {
  const allKnown = (plan: PlacementStage[]): PlacementAnswer[] =>
    plan.flatMap((stage) => stage.questions.map((q) => ({ itemId: q.itemId, exercise: q.exercise, outcome: 'exact' as const, hint: 0 as const, ms: 2000 })))

  it('propose le test au premier lancement, plus après l’avoir refusé', async () => {
    const { engine } = await setup()
    expect((await engine.homeStats(t0)).placementOffered).toBe(true)
    await engine.skipPlacement(t0)
    expect((await engine.homeStats(t0)).placementOffered).toBe(false)
  })

  it('le test porte sur les étapes avec du contenu : 5 mots et 1 conjugaison au temps de l’étape, pas encore introduits', async () => {
    const { engine } = await setup(() => 0.4)
    await engine.discover('madrid:hola', t0)
    const plan = await engine.placementPlan()
    expect(plan.map((s) => s.stageId)).toEqual(['madrid', 'toledo', 'valencia', 'barcelona', 'bilbao', 'santiago', 'salamanca', 'sevilla', 'granada', 'malaga'])
    for (const stage of plan) {
      expect(stage.questions).toHaveLength(6)
      const verb = stage.questions.at(-1)!
      expect(verb).toMatchObject({ exercise: 'conjugation' })
      // Le passé composé arrive avec Salamanca (étape 7), l’indefinido avec Málaga (étape 10).
      const tense = stage.stageId === 'malaga' ? 'indefinido' : ['salamanca', 'sevilla', 'granada'].includes(stage.stageId) ? 'perfecto' : 'presente'
      expect(engine.content.itemsById.get(verb.itemId)?.verb?.tense, stage.stageId).toBe(tense)
      expect(engine.content.itemsById.get(verb.itemId)?.stageId).toBe(stage.stageId)
    }
    expect(plan.flatMap((s) => s.questions).some((q) => q.itemId === 'madrid:hola')).toBe(false)
  })

  it('tout juste : items connus au palier 2 avec une échéance future, étapes validées, test journalisé', async () => {
    const { engine, repo } = await setup(() => 0.4)
    const plan = await engine.placementPlan()
    const result = await engine.finishPlacement(plan, allKnown(plan), t0)
    expect(result.validatedStages).toEqual(['madrid', 'toledo', 'valencia', 'barcelona', 'bilbao', 'santiago', 'salamanca', 'sevilla', 'granada', 'malaga'])
    const word = plan[0].questions[0].itemId
    const state = await repo.getState(word)
    expect(state?.ladder).toBe(2)
    expect(new Date(state!.card.dueAt).getTime()).toBeGreaterThan(at(days(1)).getTime())
    expect((await repo.getState(plan[0].questions[5].itemId))?.ladder).toBe(1)
    // Le test s'arrête à la saison 1 : la saison 2 s'ouvre, rien n'y est validé.
    expect(plan.every((stage) => engine.content.stages.find((s) => s.id === stage.stageId)?.season === 1)).toBe(true)
    const journey = await engine.journey()
    expect(journey.stages.slice(0, 10).map((s) => s.state)).toEqual(Array(10).fill('done'))
    expect(journey.stages.slice(10).every((s) => s.state !== 'done')).toBe(true)
    const stats = await engine.homeStats(t0)
    expect(stats.journeyDone).toBe(false)
    expect(journey.stages[10].stage.id).toBe('zaragoza')
    expect(stats.season2Open).toBe(true)
    expect(stats.season2Announce).toBe(true)
    expect(await repo.allPlacementLogs()).toHaveLength(1)
    expect((await engine.homeStats(t0)).placementOffered).toBe(false)
  })

  it('étapes validées : leurs items non testés arrivent en rappel direct', async () => {
    const { engine, repo } = await setup(() => 0.4)
    // Zaragoza, étape en cours, fournit d'abord les nouveautés (spec § 5.3) : on la met de côté
    // (avant tout appel au moteur, qui charge les mots écartés une seule fois) pour que les items
    // non testés des étapes validées arrivent à leur tour.
    const zaragoza = engine.content.items.filter((i) => i.stageId === 'zaragoza')
    expect(zaragoza.length).toBeGreaterThan(0)
    for (const item of zaragoza) await repo.putHiddenItem({ itemId: item.id, hiddenAt: t0.toISOString() })
    const plan = await engine.placementPlan()
    const result = await engine.finishPlacement(plan, allKnown(plan), t0)
    const validated = new Set(result.validatedStages)
    const { steps } = await engine.startSession(at(60))
    const inValidated = (s: SessionStep) => 'itemId' in s && validated.has(engine.content.itemsById.get(s.itemId)!.stageId)
    const fresh = steps.filter((s) => s.kind === 'exercise' && s.isNew && inValidated(s))
    expect(fresh.length).toBeGreaterThan(0)
    expect(fresh.every((s) => s.kind === 'exercise' && s.direct === true)).toBe(true)
    const discovered = steps.flatMap((s) => (s.kind === 'discover' ? [engine.content.itemsById.get(s.itemId)!.stageId] : []))
    expect(discovered.some((stageId) => validated.has(stageId))).toBe(false)
  })

  it('étapes validées : leurs conjugaisons à l’imparfait passent par la découverte, jamais en rappel direct', async () => {
    const { engine, repo } = await setup(() => 0.4)
    const plan = await engine.placementPlan()
    const result = await engine.finishPlacement(plan, allKnown(plan), t0)
    const validated = new Set(result.validatedStages)
    // Zaragoza et Córdoba réussies : Oviedo s'ouvre et débloque l'imparfait.
    for (const stageId of ['zaragoza', 'cordoba']) await repo.putStageProgress({ stageId, sceneDoneAt: t0.toISOString() })
    expect((await engine.journey()).current.stage.id).toBe('oviedo')
    // Seules restent visibles les conjugaisons à l'imparfait des étapes validées. Les mots écartés
    // ne sont lus qu'une fois par moteur : un second moteur sur la même base les prend en compte.
    const isTarget = (item: (typeof engine.content.items)[number]) => validated.has(item.stageId) && item.verb?.tense === 'imperfecto'
    const targets = engine.content.items.filter(isTarget)
    expect(targets.length).toBeGreaterThan(0)
    for (const item of engine.content.items) if (!isTarget(item)) await repo.putHiddenItem({ itemId: item.id, hiddenAt: t0.toISOString() })
    const engine2 = createEngine({ content: loadContent(), repo, srs: await createSrs(), newId: () => 'session-b1' })
    const { steps } = await engine2.startSession(at(60))
    const fresh = steps.filter((s) => 'itemId' in s && targets.some((t) => t.id === s.itemId))
    expect(fresh.some((s) => s.kind === 'discover')).toBe(true)
    expect(fresh.some((s) => s.kind === 'exercise' && s.direct === true)).toBe(false)
  })

  it('Zaragoza, étape en cours, fournit les premières nouveautés, découvertes comme d’habitude', async () => {
    const { engine } = await setup(() => 0.4)
    const plan = await engine.placementPlan()
    await engine.finishPlacement(plan, allKnown(plan), t0)
    const { steps } = await engine.startSession(at(60))
    const discovered = steps.flatMap((s) => (s.kind === 'discover' ? [engine.content.itemsById.get(s.itemId)!.stageId] : []))
    expect(discovered).toContain('zaragoza')
  })

  it('tout faux : rien n’est validé, le voyage reste à Madrid', async () => {
    const { engine, repo } = await setup(() => 0.4)
    const plan = await engine.placementPlan()
    const wrong = allKnown(plan).map((a) => ({ ...a, outcome: 'wrong' as const }))
    expect(await engine.finishPlacement(plan, wrong, t0)).toMatchObject({ knownItemIds: [], validatedStages: [] })
    expect(await repo.allStates()).toEqual([])
    expect((await engine.journey()).current.stage.id).toBe('madrid')
  })

  it('jauge : part des items A1 maîtrisés', async () => {
    const { engine, repo } = await setup()
    const a1 = engine.content.items.filter((i) => i.level === 'A1')
    await engine.discover('madrid:hola', t0)
    const state = (await repo.getState('madrid:hola'))!
    await repo.putState({ ...state, ladder: maxLevelFor(engine.content.itemsById.get('madrid:hola')!), card: { ...state.card, stability: 30 } })
    const { levels } = await engine.homeStats(t0)
    expect(levels.A1.ratio).toBeCloseTo(1 / a1.length)
    expect(levels.A1.reached).toBe(false)
    expect(levels.A2.ratio).toBe(0)
  })
})
