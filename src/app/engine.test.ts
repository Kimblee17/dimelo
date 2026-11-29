import { describe, expect, it } from 'vitest'
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { createEngine, type AnswerInput } from './engine'

let counter = 0
const t0 = new Date('2026-12-01T09:00:00Z')
const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000)

async function setup() {
  const repo = createRepo(openDb(`test-engine-${Date.now()}-${counter++}`))
  let ids = 0
  const engine = createEngine({ content: loadContent(), repo, srs: await createSrs(), newId: () => `session-${ids++}` })
  return { engine, repo }
}

const answer = (overrides: Partial<AnswerInput>): AnswerInput => ({
  sessionId: 'session-0',
  itemId: 'madrid:el-billete',
  exercise: 'word',
  outcome: 'exact',
  ms: 5000,
  hint: 0,
  input: 'keyboard',
  ...overrides,
})

describe('engine', () => {
  it('première session : 6 découvertes, session enregistrée', async () => {
    const { engine, repo } = await setup()
    const { sessionId, steps } = await engine.startSession(t0)
    expect(sessionId).toBe('session-0')
    expect(steps.filter((s) => s.kind === 'discover')).toHaveLength(6)
    expect(steps[0]).toEqual({ kind: 'discover', itemId: 'madrid:hola' })
    expect((await repo.getSession('session-0'))?.planned).toBe(12)
  })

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
    await engine.startSession(t0)
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ ms: 5000 }), at(10))).toBe(3)
    expect(await engine.answer(answer({ ms: 2000 }), at(60))).toBe(4)
    const state = await repo.getState('madrid:el-billete')
    expect(state?.ladder).toBe(2)
    expect(new Date(state!.card.dueAt).getTime()).toBeGreaterThan(at(60).getTime())
    expect(await repo.reviewsOfSession('session-0')).toHaveLength(2)
    expect((await repo.getSession('session-0'))?.done).toBe(2)
  })

  it('une mauvaise réponse vaut Again', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ outcome: 'wrong' }), at(10))).toBe(1)
  })

  it('bilan de fin de session', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:hola', at(1))
    await engine.answer(answer({ itemId: 'madrid:hola', ms: 5000 }), at(10))
    await engine.answer(answer({ itemId: 'madrid:hola', outcome: 'wrong' }), at(20))
    const summary = await engine.finishSession(sessionId, at(120))
    expect(summary).toEqual({ done: 2, correct: 1, successRate: 0.5, newCount: 1, durationMs: 120_000 })
    expect((await repo.getSession(sessionId))?.endedAt).toBe(at(120).toISOString())
  })

  it('statistiques de l’accueil', async () => {
    const { engine } = await setup()
    const total = engine.content.items.length
    expect(await engine.homeStats(t0)).toEqual({ due: 0, newAvailable: total, introduced: 0, mastered: 0 })
    await engine.discover('madrid:hola', t0)
    expect(await engine.homeStats(t0)).toEqual({ due: 1, newAvailable: total - 1, introduced: 1, mastered: 0 })
  })

  it('la session suivante propose les items découverts en révision', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:hola', t0)
    await engine.answer(answer({ itemId: 'madrid:hola', outcome: 'wrong' }), at(10))
    const { steps } = await engine.startSession(at(3600))
    expect(steps[0]).toEqual({ kind: 'exercise', itemId: 'madrid:hola', exercise: 'word', isNew: false })
  })
})
