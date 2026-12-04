import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine } from '../../app/engine'
import { loadContent } from '../../content'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo, type Repo } from '../../storage/repo'
import { App } from '../App'
import { JourneyScreen } from './JourneyScreen'
import { SceneScreen, sceneLineItem } from './SceneScreen'

/** Bouton trouvé puis actif : « Continuer » reste désactivé tant que la réponse n'est pas notée. */
async function readyButton(name: string) {
  const button = await screen.findByRole('button', { name })
  await waitFor(() => expect(button).toBeEnabled())
  return button
}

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

/** Réussit toutes les scènes de la saison 1. */
async function finishSeason1(engine: Engine) {
  for (const stage of engine.content.stages.filter((s) => s.season === 1)) {
    await engine.finishScene(stage.id, engine.content.scenesByStage.get(stage.id)!.lines.map(() => 3), t0)
  }
}

/** Répond à la réplique affichée au clavier, puis passe à la suivante. */
async function answerLine(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(await screen.findByLabelText('Ta réponse en espagnol'), `${text}{Enter}`)
  await user.click(await readyButton('Continuer'))
}

function renderJourney(engine: Engine) {
  const props = { onSettings: vi.fn(), onStart: vi.fn(), onScene: vi.fn() }
  render(<JourneyScreen engine={engine} {...props} />)
  return props
}

describe('écran Voyage', () => {
  it('au départ : Madrid en cours, les autres étapes verrouillées, pas de jauge B1', async () => {
    const { engine } = await makeEngine()
    renderJourney(engine)
    const list = await screen.findByRole('list', { name: 'Étapes du voyage' })
    const stages = within(list).getAllByRole('listitem')
    expect(stages[0]).toHaveTextContent('Madrid')
    expect(stages[0]).toHaveTextContent('En cours')
    expect(stages[0]).toHaveAttribute('aria-current', 'step')
    expect(stages[1]).toHaveTextContent('Verrouillée')
    expect(screen.getByRole('heading', { name: 'La llegada' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lancer la session — étape 1, Madrid' })).toBeInTheDocument()
    expect(screen.getByText(/^A2 : /)).toBeInTheDocument()
    expect(screen.queryByText(/^B1 : /)).not.toBeInTheDocument()
  })

  it('une seule surface rojo pleine : la loupe ; le bouton sous la carte est secondaire', async () => {
    const { engine } = await makeEngine()
    renderJourney(engine)
    const button = await screen.findByRole('button', { name: 'Lancer la session' })
    expect(button).not.toHaveClass('btn-primary')
    expect(document.querySelectorAll('.btn-primary')).toHaveLength(0)
  })

  it('la loupe lance la session tant que la scène n’est pas prête', async () => {
    const { engine } = await makeEngine()
    const props = renderJourney(engine)
    await userEvent.click(await screen.findByRole('button', { name: 'Lancer la session — étape 1, Madrid' }))
    expect(props.onStart).toHaveBeenCalled()
    expect(props.onScene).not.toHaveBeenCalled()
  })

  it('la loupe lance la scène dès qu’elle est prête', async () => {
    const { engine, repo } = await makeEngine()
    await readyMadrid(engine, repo, 0.7)
    const props = renderJourney(engine)
    await userEvent.click(await screen.findByRole('button', { name: 'Jouer la scène — étape 1, Madrid' }))
    expect(props.onScene).toHaveBeenCalledWith('madrid')
    expect(props.onStart).not.toHaveBeenCalled()
  })

  it('saison 1 réussie : Zaragoza en cours, la jauge B1 apparaît', async () => {
    const { engine } = await makeEngine()
    await finishSeason1(engine)
    renderJourney(engine)
    expect(await screen.findByRole('button', { name: 'Lancer la session — étape 11, Zaragoza' })).toBeInTheDocument()
    const stages = within(screen.getByRole('list', { name: 'Étapes du voyage' })).getAllByRole('listitem')
    expect(stages[10]).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('B1 : 0 %')).toBeInTheDocument()
  })

  it('une étape réussie ouvre sa fiche, qui propose de rejouer la scène', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    const props = renderJourney(engine)
    const list = await screen.findByRole('list', { name: 'Étapes du voyage' })
    await user.click(within(list).getByRole('button', { name: /^1\. Madrid/ }))
    const sheet = screen.getByRole('dialog', { name: 'Madrid — La llegada' })
    expect(within(sheet).getByText(/Réussie/)).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: 'Jouer la scène' })).not.toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Rejouer la scène' }))
    expect(props.onScene).toHaveBeenCalledWith('madrid')
    await user.click(within(sheet).getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('scène ouverte depuis Voyage', () => {
  it('la croix ramène à Voyage, comme le bouton retour', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    await engine.finishScene('madrid', [3, 3, 3, 3], t0)
    render(<App engine={engine} />)
    await user.click(within(await screen.findByRole('navigation', { name: 'Onglets' })).getByRole('button', { name: 'Voyage' }))
    const list = await screen.findByRole('list', { name: 'Étapes du voyage' })
    await user.click(within(list).getByRole('button', { name: /^1\. Madrid/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rejouer la scène' }))
    await user.click(await screen.findByRole('button', { name: 'Quitter' }))
    expect(await screen.findByRole('heading', { name: 'Voyage' })).toBeInTheDocument()
  })
})

describe('accueil — carte de l’étape', () => {
  it('pendant le chargement : pas d’étape affichée, un état neutre', async () => {
    const { engine } = await makeEngine()
    const pending: Engine = { ...engine, homeStats: () => new Promise(() => {}) }
    render(<App engine={pending} />)
    expect(await screen.findByText('Chargement de ton voyage…')).toBeInTheDocument()
    expect(screen.queryByText(/Étape 1/)).not.toBeInTheDocument()
  })

  it('pendant la saison 1, même à Málaga : pas d’annonce de la saison 2', async () => {
    const { engine } = await makeEngine()
    for (const stage of engine.content.stages.filter((s) => s.season === 1 && s.id !== 'malaga')) {
      await engine.finishScene(stage.id, engine.content.scenesByStage.get(stage.id)!.lines.map(() => 3), t0)
    }
    render(<App engine={engine} />)
    expect(await screen.findByRole('button', { name: 'Voir le voyage — étape 10, Málaga' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Saison 2 : la nouvelle vie' })).not.toBeInTheDocument()
  })

  it('Málaga réussie : la saison 2 s’annonce, Zaragoza devient l’étape en cours', async () => {
    const { engine } = await makeEngine()
    await finishSeason1(engine)
    await engine.skipPlacement(t0) // Sinon l’offre du test, prioritaire, passe devant.
    render(<App engine={engine} />)
    expect(await screen.findByRole('heading', { name: 'Saison 2 : la nouvelle vie' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Voir le voyage — étape 11, Zaragoza' })).toBeInTheDocument()
    expect((await engine.homeStats(t0)).journeyDone).toBe(false)
  })

  it('l’annonce de la saison 2 a son action : « Voir le voyage » ouvre l’onglet Voyage', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    await finishSeason1(engine)
    await engine.skipPlacement(t0)
    render(<App engine={engine} />)
    const announce = (await screen.findByRole('heading', { name: 'Saison 2 : la nouvelle vie' })).closest('section')!
    expect(within(announce).getByRole('button', { name: 'Masquer' })).toBeInTheDocument()
    const action = within(announce).getByRole('button', { name: 'Voir le voyage' })
    // Une seule surface rouge pleine : le bouton de session.
    expect(action).not.toHaveClass('btn-primary')
    await user.click(action)
    expect(await screen.findByRole('heading', { name: 'Voyage' })).toBeInTheDocument()
  })

  it('l’annonce disparaît dès qu’un mot de Zaragoza a été vu', async () => {
    const { engine } = await makeEngine()
    await finishSeason1(engine)
    expect((await engine.homeStats(t0)).season2Announce).toBe(true)
    const first = engine.content.items.find((i) => i.stageId === 'zaragoza' && i.kind !== 'verb')!
    await engine.discover(first.id, t0)
    expect(await engine.homeStats(t0)).toMatchObject({ season2Open: true, season2Announce: false })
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
    await user.click(await screen.findByRole('button', { name: 'Jouer la scène' }))
    expect(await screen.findByRole('heading', { name: 'Llegada al hotel' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Commencer' }))
    for (const line of engine.content.scenesByStage.get('madrid')!.lines) await answerLine(user, line.modelEs)
    expect(await screen.findByRole('heading', { name: '¡Enhorabuena!' })).toBeInTheDocument()
    expect(screen.getByText(/l’étape 2, Toledo, est ouverte/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    expect(await screen.findByRole('button', { name: 'Voir le voyage — étape 2, Toledo' })).toBeInTheDocument()
  })

  it('deux répliques ratées : scène à rejouer, Madrid reste l’étape en cours', async () => {
    const user = userEvent.setup()
    const { engine, repo } = await makeEngine()
    await readyMadrid(engine, repo, 0.7)
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Jouer la scène' }))
    await user.click(await screen.findByRole('button', { name: 'Commencer' }))
    const lines = engine.content.scenesByStage.get('madrid')!.lines
    await answerLine(user, 'no sé')
    await answerLine(user, 'no sé')
    await answerLine(user, lines[2].modelEs)
    await answerLine(user, lines[3].modelEs)
    expect(await screen.findByRole('heading', { name: 'Presque !' })).toBeInTheDocument()
    expect(screen.getByText(/2 répliques ratées/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rejouer la scène' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitter' })).not.toBeInTheDocument()
    await waitFor(async () => expect((await engine.journey()).current.stage.id).toBe('madrid'))
  })

  /** Ouvre la scène de Madrid et attend que « Commencer » soit actif. */
  async function startMadrid(engine: Engine) {
    render(<SceneScreen engine={engine} stageId="madrid" onDone={vi.fn()} />)
    const start = await screen.findByRole('button', { name: 'Commencer' })
    await waitFor(() => expect(start).toBeEnabled())
    return start
  }

  it('« Commencer » prend le focus dès qu’il est actif ; « Quitter » est proposé pendant la scène', async () => {
    const { engine } = await makeEngine()
    const start = await startMadrid(engine)
    await waitFor(() => expect(start).toHaveFocus())
    expect(screen.getByRole('button', { name: 'Quitter' })).toBeInTheDocument()
  })

  it('enregistrement impossible : annoncé comme tel ; « Rejouer la scène » repart à la réplique 1', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    vi.spyOn(engine, 'finishScene').mockRejectedValue(new Error('base indisponible'))
    await user.click(await startMadrid(engine))
    const lines = engine.content.scenesByStage.get('madrid')!.lines
    for (const line of lines) await answerLine(user, line.modelEs)
    expect(await screen.findByRole('heading', { name: 'Résultat non enregistré' })).toBeInTheDocument()
    expect(screen.getByText('Ta progression n’a pas pu être enregistrée. Rejoue la scène dans un instant.')).toBeInTheDocument()
    expect(screen.queryByText(/Presque/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitter' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retour à l’accueil' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Rejouer la scène' }))
    expect(await screen.findByText(`« ${lines[0].npcEs} »`)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Répliques' })).toHaveAttribute('aria-valuenow', '0')
  })

  it('réussite enregistrée mais voyage illisible : « Scène réussie ! » sans étape suivante', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    vi.spyOn(engine, 'journey').mockRejectedValue(new Error('base indisponible'))
    await user.click(await startMadrid(engine))
    for (const line of engine.content.scenesByStage.get('madrid')!.lines) await answerLine(user, line.modelEs)
    expect(await screen.findByRole('heading', { name: '¡Enhorabuena!' })).toHaveAttribute('lang', 'es')
    expect(screen.getByText('Scène réussie ! Les étapes suivantes du voyage arrivent bientôt.')).toBeInTheDocument()
    expect(screen.queryByText(/non enregistré/)).not.toBeInTheDocument()
  })
})
