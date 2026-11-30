import { describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { openDb, type ReviewLogRow, type SessionLogRow } from './db'
import { createRepo } from './repo'
import { createSrs, serializeCard } from '../srs/scheduler'

let counter = 0
const freshRepo = () => createRepo(openDb(`test-repo-${Date.now()}-${counter++}`))

function log(overrides: Partial<ReviewLogRow>): Omit<ReviewLogRow, 'id'> {
  return {
    itemId: 'madrid:hola',
    sessionId: 's1',
    exercise: 'word',
    outcome: 'exact',
    rating: 3,
    ms: 5000,
    hint: 0,
    input: 'keyboard',
    at: '2026-12-01T09:00:00.000Z',
    ...overrides,
  }
}

describe('repo', () => {
  it('enregistre et relit un état', async () => {
    const repo = freshRepo()
    const srs = await createSrs()
    const card = serializeCard(srs.newCard(new Date('2026-12-01T09:00:00Z')))
    await repo.putState({ itemId: 'madrid:hola', card, ladder: 1, streakAtLevel: 0, introducedAt: '2026-12-01T09:00:00.000Z' })
    expect((await repo.getState('madrid:hola'))?.ladder).toBe(1)
    expect(await repo.allStates()).toHaveLength(1)
  })

  it('renvoie les temps des réponses justes, les plus récentes en premier', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ ms: 1000, at: '2026-12-01T09:00:01.000Z' }))
    await repo.addReview(log({ ms: 2000, at: '2026-12-01T09:00:03.000Z' }))
    await repo.addReview(log({ ms: 9999, at: '2026-12-01T09:00:04.000Z', outcome: 'wrong' }))
    await repo.addReview(log({ ms: 3000, at: '2026-12-01T09:00:02.000Z', exercise: 'cloze' }))
    expect(await repo.recentCorrectMs('word')).toEqual([2000, 1000])
    expect(await repo.recentCorrectMs('word', 1)).toEqual([2000])
  })

  it('retrouve les réponses d’une session et la session elle-même', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ sessionId: 'a' }))
    await repo.addReview(log({ sessionId: 'b' }))
    await repo.putSession({
      id: 'a', startedAt: '2026-12-01T09:00:00.000Z', targetMin: 12, mode: 'normal',
      planned: 10, done: 0, success: 0, reviewSuccess: 0, newCount: 0,
    })
    expect(await repo.reviewsOfSession('a')).toHaveLength(1)
    expect((await repo.getSession('a'))?.planned).toBe(10)
  })
})

const session = (id: string, startedAt: string): SessionLogRow => ({
  id, startedAt, targetMin: 12, mode: 'normal', planned: 0, done: 0, success: 0, reviewSuccess: 0, newCount: 0,
})

describe('repo — M2', () => {
  it('dernières réponses toutes sessions confondues, les plus récentes en premier', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ itemId: 'a', at: '2026-12-01T09:00:01.000Z' }))
    await repo.addReview(log({ itemId: 'b', at: '2026-12-01T09:00:03.000Z', sessionId: 's2' }))
    await repo.addReview(log({ itemId: 'c', at: '2026-12-01T09:00:02.000Z' }))
    expect((await repo.recentReviews(2)).map((r) => r.itemId)).toEqual(['b', 'c'])
  })

  it('sessions de la plus récente à la plus ancienne', async () => {
    const repo = freshRepo()
    await repo.putSession(session('vieille', '2026-12-01T09:00:00.000Z'))
    await repo.putSession(session('recente', '2026-12-03T09:00:00.000Z'))
    expect((await repo.allSessions()).map((s) => s.id)).toEqual(['recente', 'vieille'])
  })

  it('enregistre et relit les réglages', async () => {
    const repo = freshRepo()
    expect(await repo.getSettings()).toBeUndefined()
    await repo.putSettings({ id: 'settings', targetMin: 15 })
    expect(await repo.getSettings()).toEqual({ id: 'settings', targetMin: 15 })
  })

  it('exporte tout, puis remplace tout le contenu', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ itemId: 'ancien' }))
    await repo.putSession(session('ancienne', '2026-12-01T09:00:00.000Z'))
    const other = freshRepo()
    await other.addReview(log({ itemId: 'importe' }))
    await other.putSettings({ id: 'settings', targetMin: 10 })
    await repo.replaceAll(await other.exportAll())
    const data = await repo.exportAll()
    expect(data.reviewLogs.map((r) => r.itemId)).toEqual(['importe'])
    expect(data.sessionLogs).toEqual([])
    expect(data.settings).toEqual({ id: 'settings', targetMin: 10 })
  })

  it('journalise les tests de positionnement, les exporte et les remplace', async () => {
    const repo = freshRepo()
    const log = { at: '2026-12-01T09:00:00.000Z', stagesTested: ['madrid'], knownItemIds: ['madrid:hola'], validatedStages: [] }
    await repo.addPlacementLog(log)
    expect(await repo.allPlacementLogs()).toEqual([{ ...log, id: 1 }])
    const other = freshRepo()
    await other.replaceAll(await repo.exportAll())
    expect(await other.allPlacementLogs()).toEqual([{ ...log, id: 1 }])
  })

  it('enregistre, relit, exporte et remplace les records des défis', async () => {
    const repo = freshRepo()
    const record = { key: 'burst:famille', best: 9, history: [{ at: '2026-12-01T09:00:00.000Z', score: 9 }] }
    await repo.putChallengeRecord(record)
    expect(await repo.getChallengeRecord('burst:famille')).toEqual(record)
    expect(await repo.allChallengeRecords()).toEqual([record])
    const other = freshRepo()
    await other.replaceAll(await repo.exportAll())
    expect(await other.allChallengeRecords()).toEqual([record])
    await other.replaceAll({ ...(await freshRepo().exportAll()) })
    expect(await other.allChallengeRecords()).toEqual([])
  })

  it('la version 2 de la base garde les données de la version 1', async () => {
    const name = `test-migration-${Date.now()}`
    const v1 = new Dexie(name)
    v1.version(1).stores({ itemStates: 'itemId', reviewLogs: '++id, itemId, sessionId, exercise, at', sessionLogs: 'id, startedAt' })
    await v1.table('sessionLogs').put(session('m1', '2026-12-01T09:00:00.000Z'))
    v1.close()
    const repo = createRepo(openDb(name))
    expect((await repo.allSessions()).map((s) => s.id)).toEqual(['m1'])
    expect(await repo.getSettings()).toBeUndefined()
  })
})
