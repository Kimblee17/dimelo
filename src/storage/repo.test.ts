import { describe, expect, it } from 'vitest'
import { openDb, type ReviewLogRow } from './db'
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
