import { describe, expect, it } from 'vitest'
import { loadContent } from '../content'
import { CARNET_ID } from '../content/carnet'
import type { Content, Item } from '../content/types'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { parseBackup } from '../storage/backup'
import { createRepo } from '../storage/repo'
import { createEngine } from './engine'

let counter = 0
const t0 = new Date('2026-12-01T09:00:00Z')

const imported = (id: string, level: 'A1' | 'A2'): Item => ({
  id,
  kind: 'word',
  es: `palabra ${id}`,
  fr: `mot ${id}`,
  accept: [],
  level,
  stageId: CARNET_ID,
  tags: [],
  source: 'anki',
  cloze: [{ es: 'Es una ___.', fr: 'C’est un mot.', answer: `palabra ${id}` }],
})

/** Contenu livré, plus deux mots importés dans le carnet : un A1 et un A2. */
function contentWithCarnet(): Content {
  const base = loadContent()
  const items = [...base.items.filter((item) => item.stageId !== CARNET_ID), imported('anki:a1', 'A1'), imported('anki:a2', 'A2')]
  return { ...base, items, itemsById: new Map(items.map((item) => [item.id, item])) }
}

async function setup(content = contentWithCarnet()) {
  const repo = createRepo(openDb(`test-carnet-${Date.now()}-${counter++}`))
  let ids = 0
  const engine = createEngine({ content, repo, srs: await createSrs(), newId: () => `id-${ids++}` })
  return { engine, repo }
}

const discovered = (steps: { kind: string; itemId?: string }[]) => steps.filter((s) => s.kind === 'discover').map((s) => s.itemId)

describe('engine — Mon carnet (M6)', () => {
  it('au départ, un mot importé A1 arrive en troisième nouveauté ; l’A2 attend Santiago', async () => {
    const { engine } = await setup()
    const { steps } = await engine.startSession(t0)
    const fresh = discovered(steps)
    expect(fresh[2]).toBe('anki:a1')
    expect(fresh).not.toContain('anki:a2')
  })

  it('un mot ajouté passe avant les mots importés et figure au carnet', async () => {
    const { engine } = await setup()
    const item = await engine.addUserItem({ es: 'el gato', fr: 'le chat', example: 'Tengo un gato.' }, t0)
    expect(item.id).toBe('user:id-0')
    expect(engine.content.itemsById.get(item.id)).toEqual(item)
    const entries = await engine.carnet()
    expect(entries[0]).toEqual({ item, mine: true, status: 'new' })
    expect(entries.map((e) => e.item.id)).toEqual(['user:id-0', 'anki:a1', 'anki:a2'])
    expect(discovered((await engine.startSession(t0)).steps)[2]).toBe('user:id-0')
  })

  it('refuse un mot sans espagnol ou sans traduction', async () => {
    const { engine } = await setup()
    await expect(engine.addUserItem({ es: ' ', fr: 'x' }, t0)).rejects.toThrow('Il faut le mot en espagnol')
  })

  it('modifier garde l’id et la date ; supprimer efface aussi la progression', async () => {
    const { engine, repo } = await setup()
    const item = await engine.addUserItem({ es: 'el gato', fr: 'le chat' }, t0)
    const updated = await engine.updateUserItem(item.id, { es: 'el gato', fr: 'le chat (animal)', level: 'A1' })
    expect(updated).toMatchObject({ id: item.id, createdAt: item.createdAt, fr: 'le chat (animal)', level: 'A1' })
    await engine.discover(item.id, t0)
    await engine.deleteUserItem(item.id)
    expect(await repo.getState(item.id)).toBeUndefined()
    expect(engine.content.itemsById.has(item.id)).toBe(false)
    await expect(engine.updateUserItem('anki:a1', { es: 'x', fr: 'y' })).rejects.toThrow('inconnu')
    await expect(engine.deleteUserItem('madrid:hola')).rejects.toThrow('inconnu')
    await expect(engine.setHidden('madrid:hola', true, t0)).rejects.toThrow('inconnu')
  })

  for (const change of ['supprimé', 'mis de côté'] as const) {
    it(`une session reprise ne propose plus un mot ${change} pendant la pause`, async () => {
      const { engine, repo } = await setup()
      const id = change === 'supprimé' ? (await engine.addUserItem({ es: 'el gato', fr: 'le chat' }, t0)).id : 'anki:a1'
      const first = await engine.startSession(t0)
      const mentions = (steps: typeof first.steps) => steps.some((s) => 'itemId' in s && s.itemId === id)
      expect(mentions(first.steps)).toBe(true)
      // L'utilisateur a passé la première étape, puis fait une pause.
      await engine.saveProgress(first.sessionId, first.steps, 1)
      if (change === 'supprimé') await engine.deleteUserItem(id)
      else await engine.setHidden(id, true, t0)
      const resumed = await engine.startSession(new Date(t0.getTime() + 60_000))
      expect(resumed.sessionId).toBe(first.sessionId)
      expect(mentions(resumed.steps)).toBe(false)
      expect(resumed.index).toBe(1)
      expect((await repo.getSession(first.sessionId))?.steps).toEqual(resumed.steps)
      if (change === 'supprimé') {
        // Une découverte d'un mot qui n'existe plus n'écrit rien.
        await engine.discover(id, t0)
        expect(await repo.getState(id)).toBeUndefined()
      }
    })
  }

  it('un mot mis de côté n’est plus proposé, ni en nouveauté ni en révision, puis peut être repris', async () => {
    const { engine } = await setup()
    await engine.discover('anki:a1', t0)
    await engine.setHidden('anki:a1', true, t0)
    expect((await engine.carnet()).find((e) => e.item.id === 'anki:a1')?.status).toBe('hidden')
    const later = new Date(t0.getTime() + 30 * 86_400_000)
    const { steps } = await engine.startSession(later)
    expect(steps.some((s) => 'itemId' in s && s.itemId === 'anki:a1')).toBe(false)
    await engine.setHidden('anki:a1', false, later)
    expect((await engine.carnet()).find((e) => e.item.id === 'anki:a1')?.status).toBe('learning')
  })

  it('la jauge de niveau ignore le carnet', async () => {
    const plain = await setup(loadContent())
    const withCarnet = await setup()
    expect((await withCarnet.engine.homeStats(t0)).levels).toEqual((await plain.engine.homeStats(t0)).levels)
  })

  it('la sauvegarde emporte les mots du carnet et les mots mis de côté', async () => {
    const source = await setup()
    const item = await source.engine.addUserItem({ es: 'el gato', fr: 'le chat' }, t0)
    await source.engine.setHidden('anki:a2', true, t0)
    const backup = await source.engine.exportBackup(t0)
    const target = await setup()
    await target.engine.importBackup(backup)
    expect(target.engine.content.itemsById.get(item.id)).toEqual(item)
    expect((await target.engine.carnet()).find((e) => e.item.id === 'anki:a2')?.status).toBe('hidden')
  })

  it('un mot du carnet de niveau B1 traverse la sauvegarde avec son niveau', async () => {
    const source = await setup()
    const added = await source.engine.addUserItem({ es: 'la hipoteca', fr: 'le prêt immobilier' }, t0)
    const item = await source.engine.updateUserItem(added.id, { es: 'la hipoteca', fr: 'le prêt immobilier', level: 'B1' })
    expect(item.level).toBe('B1')
    // Comme dans l'app : écrit en JSON, relu et validé, puis importé.
    const file = JSON.stringify(await source.engine.exportBackup(t0))
    const target = await setup()
    await target.engine.importBackup(parseBackup(file))
    expect(target.engine.content.itemsById.get(item.id)).toMatchObject({ level: 'B1', es: 'la hipoteca' })
  })
})
