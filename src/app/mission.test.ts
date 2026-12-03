import { describe, expect, it } from 'vitest'
import { buildContent, loadContent } from '../content'
import missionsJson from '../content/missions.json'
import scenesJson from '../content/scenes.json'
import stagesJson from '../content/stages.json'
import type { Stage } from '../content/types'
import { validateMission } from '../content/validate'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { createEngine } from './engine'

let counter = 0
const t0 = new Date('2026-12-01T09:00:00Z')

async function setup() {
  const repo = createRepo(openDb(`test-mission-${Date.now()}-${counter++}`))
  const engine = createEngine({ content: loadContent(), repo, srs: await createSrs() })
  return { engine, repo }
}

describe('contenu — missions', () => {
  it('une mission valide par étape de la saison 1 et par étape de la saison 2 qui a une scène', () => {
    const { content, errors } = buildContent(stagesJson as Stage[], [], [], [...scenesJson], [...missionsJson])
    expect(errors).toEqual([])
    const expected = content.stages.filter((s) => s.season === 1 || content.scenesByStage.has(s.id)).map((s) => s.id)
    expect([...content.missionsByStage.keys()]).toEqual(expected)
  })

  it('refuse une mission incomplète ou aux sous-objectifs en double', () => {
    const valid = missionsJson[0]
    expect(validateMission(valid)).toBeNull()
    expect(validateMission({ ...valid, steps: [valid.steps[0]] })).toMatch(/2 ou 3/)
    expect(validateMission({ ...valid, steps: [valid.steps[0], valid.steps[0]] })).toMatch(/double/)
    expect(validateMission({ ...valid, character: { name: 'X' } })).toMatch(/personnage/)
  })
})

describe('engine — mode IA', () => {
  it('garde la clé hors de la sauvegarde ; la clé vide est refusée', async () => {
    const { engine } = await setup()
    expect(await engine.apiKey()).toBeUndefined()
    await expect(engine.setApiKey('  ')).rejects.toThrow()
    await engine.setApiKey(' sk-ant-secret ')
    expect(await engine.apiKey()).toBe('sk-ant-secret')
    const backup = await engine.exportBackup(t0)
    expect(JSON.stringify(backup)).not.toContain('sk-ant-secret')
    await engine.importBackup(backup)
    expect(await engine.apiKey()).toBe('sk-ant-secret')
    await engine.deleteApiKey()
    expect(await engine.apiKey()).toBeUndefined()
  })

  it('modèle Opus par défaut ; dépense cumulée puis remise à zéro', async () => {
    const { engine } = await setup()
    expect((await engine.getSettings()).aiModel).toBe('opus')
    await engine.updateSettings({ aiModel: 'haiku' })
    await engine.addAiSpend(0.05, t0)
    await engine.addAiSpend(0.1, new Date('2026-12-02T09:00:00Z'))
    const settings = await engine.getSettings()
    expect(settings.aiModel).toBe('haiku')
    expect(settings.aiSpend?.usd).toBeCloseTo(0.15)
    expect(settings.aiSpend?.since).toBe(t0.toISOString())
    await engine.updateSettings({ targetMin: 15 })
    expect((await engine.getSettings()).aiSpend?.usd).toBeCloseTo(0.15)
    await engine.resetAiSpend(new Date('2026-12-03T09:00:00Z'))
    expect((await engine.getSettings()).aiSpend).toEqual({ usd: 0, since: '2026-12-03T09:00:00.000Z' })
  })

  it('missions : seule Madrid est ouverte au départ', async () => {
    const { engine } = await setup()
    const missions = await engine.missions()
    expect(missions).toHaveLength(engine.content.missionsByStage.size)
    expect(missions.filter((m) => m.available).map((m) => m.stage.id)).toEqual(['madrid'])
  })

  it('mots transmis : seulement des mots déjà vus, sans verbe conjugué', async () => {
    const { engine } = await setup()
    expect(await engine.conversationWords('madrid')).toEqual([])
    await engine.discover('madrid:hola', t0)
    await engine.discover('madrid:el-billete', t0)
    const verb = engine.content.items.find((i) => i.stageId === 'madrid' && i.kind === 'verb')!
    await engine.discover(verb.id, t0)
    const words = await engine.conversationWords('madrid')
    expect(words.map((w) => w.id).sort()).toEqual(['madrid:el-billete', 'madrid:hola'])
    expect(words[0].fr).not.toBe('')
  })

  it('fin de conversation : révisions Good et Again, mission réussie une fois', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:hola', t0)
    await engine.discover('madrid:el-billete', t0)
    const before = (await repo.getState('madrid:hola'))!
    const later = new Date('2026-12-02T09:00:00Z')
    await engine.finishConversation(
      'madrid',
      { succeeded: true, offered: ['madrid:hola', 'madrid:el-billete', 'madrid:jamas-vu'], used: ['madrid:hola'], missed: ['madrid:el-billete', 'madrid:jamas-vu'] },
      later,
    )
    const hola = (await repo.getState('madrid:hola'))!
    const billete = (await repo.getState('madrid:el-billete'))!
    expect(hola.card).not.toEqual(before.card)
    expect(hola.ladder).toBe(before.ladder)
    expect(new Date(hola.card.dueAt).getTime()).toBeGreaterThan(new Date(billete.card.dueAt).getTime())
    expect(await repo.getState('madrid:jamas-vu')).toBeUndefined()
    expect((await engine.missions())[0].doneAt).toBe(later.toISOString())
    await engine.finishConversation('madrid', { succeeded: true, offered: [], used: [], missed: [] }, new Date('2026-12-05T09:00:00Z'))
    expect((await engine.missions())[0].doneAt).toBe(later.toISOString())
  })

  it('mission réussie sur une étape ouverte sans progression : l’étape n’est pas réussie pour autant', async () => {
    const { engine } = await setup()
    await engine.finishConversation('madrid', { succeeded: true, offered: [], used: [], missed: [] }, t0)
    expect((await engine.missions())[0].doneAt).toBe(t0.toISOString())
    const madrid = (await engine.journey()).stages.find((view) => view.stage.id === 'madrid')!
    expect(madrid.state).toBe('open')
  })

  it('écritures de réglages croisées : aucune n’est perdue', async () => {
    const { engine } = await setup()
    await Promise.all([
      engine.addAiSpend(0.05, t0),
      engine.updateSettings({ aiModel: 'haiku' }),
      engine.addAiSpend(0.1, t0),
      engine.exportBackup(t0),
    ])
    const settings = await engine.getSettings()
    expect(settings.aiModel).toBe('haiku')
    expect(settings.aiSpend?.usd).toBeCloseTo(0.15)
    expect(settings.lastBackupAt).toBe(t0.toISOString())
    await Promise.all([engine.addAiSpend(0.2, t0), engine.resetAiSpend(t0)])
    expect((await engine.getSettings()).aiSpend?.usd).toBe(0)
  })
})
