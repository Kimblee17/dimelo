import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine } from '../../app/engine'
import { loadContent } from '../../content'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo, type Repo } from '../../storage/repo'
import { App } from '../App'
import { MapScreen } from './MapScreen'
import { sceneLineItem } from './SceneScreen'

let counter = 0
async function makeEngine(): Promise<{ engine: Engine; repo: Repo }> {
  const repo = createRepo(openDb(`test-journey-${Date.now()}-${counter++}`))
  return { engine: createEngine({ content: loadContent(), repo, srs: await createSrs() }), repo }
}
const t0 = new Date('2026-12-01T09:00:00Z')

/** Met `share` des items de Madrid au palier 2 : la scène devient disponible à partir de 70 %. */
async function readyMadrid(engine: Engine, repo: Repo, share: number) {
  const madrid = engine.content.items.filter((i) => i.stageId === 'madrid' && i.kind !== 'verb')
  for (const item of madrid.slice(0, Math.ceil(madrid.length * share))) {
    await engine.discover(item.id, t0)
    await repo.putState({ ...(await repo.getState(item.id))!, ladder: 2 })
  }
}

/** Répond à la réplique affichée au clavier, puis passe à la suivante. */
async function answerLine(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(await screen.findByLabelText('Ta réponse en espagnol'), `${text}{Enter}`)
  await user.click(await screen.findByRole('button', { name: 'Continuer' }))
}

describe('MapScreen', () => {
  it('au départ : Madrid en cours, Tolède verrouillée, les étapes sans contenu à venir', async () => {
    const { engine } = await makeEngine()
    render(<MapScreen engine={engine} onBack={vi.fn()} onScene={vi.fn()} />)
    const stages = await screen.findAllByRole('listitem')
    expect(stages).toHaveLength(10)
    expect(stages[0]).toHaveTextContent('En cours')
    expect(stages[0]).toHaveTextContent('0 mots sur 45 bien installés')
    expect(stages[0]).toHaveAttribute('aria-current', 'step')
    expect(stages[1]).toHaveTextContent('Verrouillée')
    expect(stages[2]).toHaveTextContent('Bientôt')
    expect(screen.queryByRole('button', { name: 'Jouer la scène' })).not.toBeInTheDocument()
  })

  it('scène disponible : bouton « Jouer la scène »', async () => {
    const { engine, repo } = await makeEngine()
    await readyMadrid(engine, repo, 0.7)
    const onScene = vi.fn()
    render(<MapScreen engine={engine} onBack={vi.fn()} onScene={onScene} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Jouer la scène' }))
    expect(onScene).toHaveBeenCalledWith('madrid')
  })
})

describe('scène d’une étape', () => {
  it('chaque réplique devient une situation : réplique, consigne, mots-clés, modèle', () => {
    const scene = loadContent().scenesByStage.get('madrid')!
    expect(sceneLineItem(scene, 2).situations).toEqual([
      { promptEs: 'Muy bien. ¿Para cuántas noches?', promptFr: 'Réponds : pour deux nuits.', keywords: [['dos noches']], modelEs: 'Para dos noches.' },
    ])
  })

  it('scène réussie depuis l’accueil : Tolède s’ouvre et devient l’étape en cours', async () => {
    const user = userEvent.setup()
    const { engine, repo } = await makeEngine()
    await readyMadrid(engine, repo, 0.7)
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Jouer la scène de l’étape' }))
    expect(await screen.findByRole('heading', { name: 'Llegada al hotel' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Commencer' }))
    for (const line of engine.content.scenesByStage.get('madrid')!.lines) await answerLine(user, line.modelEs)
    expect(await screen.findByRole('heading', { name: '¡Enhorabuena!' })).toBeInTheDocument()
    expect(screen.getByText(/l’étape 2, Toledo, est ouverte/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    expect(await screen.findByRole('heading', { name: 'Toledo — La familia' })).toBeInTheDocument()
  })

  it('deux répliques ratées : scène à rejouer, Madrid reste l’étape en cours', async () => {
    const user = userEvent.setup()
    const { engine, repo } = await makeEngine()
    await readyMadrid(engine, repo, 0.7)
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Jouer la scène de l’étape' }))
    await user.click(await screen.findByRole('button', { name: 'Commencer' }))
    const lines = engine.content.scenesByStage.get('madrid')!.lines
    await answerLine(user, 'no sé')
    await answerLine(user, 'no sé')
    await answerLine(user, lines[2].modelEs)
    await answerLine(user, lines[3].modelEs)
    expect(await screen.findByRole('heading', { name: 'Presque !' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rejouer la scène' })).toBeInTheDocument()
    await waitFor(async () => expect((await engine.journey()).current.stage.id).toBe('madrid'))
  })
})
