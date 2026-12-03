import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine } from '../../app/engine'
import { loadContent } from '../../content'
import { conjugated } from '../../content/verbs'
import type { PlacementStage } from '../../placement/placement'
import type { SessionStep } from '../../session/compose'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo, type Repo } from '../../storage/repo'
import { App } from '../App'
import { SessionScreen } from './SessionScreen'

/** Bouton trouvé puis actif : « Continuer » reste désactivé tant que la réponse n'est pas notée. */
async function readyButton(name: string) {
  const button = await screen.findByRole('button', { name })
  await waitFor(() => expect(button).toBeEnabled())
  return button
}


let counter = 0
async function makeEngine(): Promise<{ engine: Engine; repo: Repo }> {
  const repo = createRepo(openDb(`test-placement-${Date.now()}-${counter++}`))
  return { engine: createEngine({ content: loadContent(), repo, srs: await createSrs(), random: () => 0.4 }), repo }
}
const t0 = new Date('2026-12-01T09:00:00Z')

/** Bonne réponse à une question du test. */
function answerOf(engine: Engine, question: PlacementStage['questions'][number]): string {
  const item = engine.content.itemsById.get(question.itemId)!
  if (question.exercise === 'word') return item.es
  const verb = engine.content.verbsById.get(item.verb!.verbId)!
  return conjugated(verb, item.verb!.tense, question.person!).form
}

/** Répond à la carte affichée au clavier, puis passe à la suivante. */
async function answer(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(await screen.findByLabelText('Ta réponse en espagnol'), `${text}{Enter}`)
  await user.click(await readyButton('Continuer'))
}

describe('accueil — premier lancement', () => {
  it('propose le test ; « Non merci » le retire, la jauge reste affichée', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    render(<App engine={engine} />)
    expect(await screen.findByRole('heading', { name: 'Tu connais déjà un peu d’espagnol ?' })).toBeInTheDocument()
    expect(screen.getByText('A1 : 0 %')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Niveau A2 maîtrisé' })).toHaveAttribute('aria-valuenow', '0')
    await user.click(screen.getByRole('button', { name: 'Non merci, je commence à Madrid' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Tu connais déjà un peu d’espagnol ?' })).not.toBeInTheDocument())
    expect(screen.getByText('A1 : 0 %')).toBeInTheDocument()
  })
})

describe('test de positionnement', () => {
  it('tout juste : éléments rangés, les étapes avec du contenu validées, l’accueil le montre', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const plan = await engine.placementPlan()
    const fixed: Engine = { ...engine, placementPlan: async () => plan }
    render(<App engine={fixed} />)
    await user.click(await screen.findByRole('button', { name: 'Faire le test' }))
    await user.click(await screen.findByRole('button', { name: 'Commencer le test' }))
    expect(await screen.findByText('Étape 1 · Madrid — question 1 sur 6')).toBeInTheDocument()
    for (const stage of plan) for (const question of stage.questions) await answer(user, answerOf(engine, question))
    expect(await screen.findByRole('heading', { name: 'Test terminé' })).toBeInTheDocument()
    expect(screen.getByText('60 éléments déjà connus : rangés dans tes révisions.')).toBeInTheDocument()
    expect(screen.getByText(/Étapes validées : Madrid, Toledo, Valencia, Barcelona, Bilbao, Santiago, Salamanca, Sevilla, Granada, Málaga\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    // Le test valide toute la saison 1 : la saison 2 s'ouvre et s'annonce.
    expect(await screen.findByRole('heading', { name: 'Saison 2 : la nouvelle vie' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Zaragoza — Buscar piso' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tu connais déjà un peu d’espagnol ?' })).not.toBeInTheDocument()
    // 60 questions au clavier : plus long que la limite par défaut de 5 s.
  }, 120_000)

  it('tout raté : rien n’est validé, le voyage commence à Madrid', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Faire le test' }))
    await user.click(await screen.findByRole('button', { name: 'Commencer le test' }))
    for (let i = 0; i < 12; i++) {
      await user.click(await screen.findByRole('button', { name: 'Je ne sais pas' }))
      await user.click(await readyButton('Continuer'))
    }
    expect(await screen.findByText('Aucun nouveau mot n’était déjà connu : ils arriveront en découverte, au fil des sessions.')).toBeInTheDocument()
    expect(screen.queryByText(/Étape validée|Étapes validées/)).not.toBeInTheDocument()
    expect((await engine.journey()).current.stage.id).toBe('madrid')
  })

  it('depuis les réglages : « Refaire le test », puis retour aux réglages', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Réglages' }))
    await user.click(await screen.findByRole('button', { name: 'Refaire le test' }))
    await user.click(await screen.findByRole('button', { name: 'Plus tard' }))
    expect(await screen.findByRole('heading', { name: 'Test de positionnement' })).toBeInTheDocument()
  })

  it('plus rien à tester : le test le dit', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const empty: Engine = { ...engine, placementPlan: async () => [] }
    render(<App engine={empty} />)
    await user.click(await screen.findByRole('button', { name: 'Faire le test' }))
    expect(await screen.findByRole('heading', { name: 'Rien à tester' })).toBeInTheDocument()
  })

  it('depuis les réglages, le bouton de sortie ramène aux réglages', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const empty: Engine = { ...engine, placementPlan: async () => [] }
    render(<App engine={empty} />)
    await user.click(await screen.findByRole('button', { name: 'Réglages' }))
    await user.click(await screen.findByRole('button', { name: 'Refaire le test' }))
    expect(await screen.findByRole('heading', { name: 'Rien à tester' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour aux réglages' }))
    expect(await screen.findByRole('heading', { name: 'Test de positionnement' })).toBeInTheDocument()
  })

  it('erreur de préparation : titre neutre', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const broken: Engine = { ...engine, placementPlan: async () => Promise.reject(new Error('boom')) }
    render(<App engine={broken} />)
    await user.click(await screen.findByRole('button', { name: 'Faire le test' }))
    expect(await screen.findByRole('heading', { name: 'Le test n’a pas pu aboutir' })).toBeInTheDocument()
  })
})

describe('rappel direct', () => {
  it('raté : la fiche de découverte s’affiche juste après', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const started = await engine.startSession(t0)
    const steps: SessionStep[] = [
      { kind: 'exercise', itemId: 'madrid:hola', exercise: 'word', isNew: true, direct: true },
      { kind: 'exercise', itemId: 'madrid:adios', exercise: 'word', isNew: false },
    ]
    const stubbed: Engine = { ...engine, startSession: async () => ({ ...started, steps, index: 0 }) }
    render(<SessionScreen engine={stubbed} onFinish={vi.fn()} onPause={vi.fn()} now={() => t0} />)
    await user.click(await screen.findByRole('button', { name: 'Je ne sais pas' }))
    await user.click(await readyButton('Continuer'))
    expect(await screen.findByRole('button', { name: 'Je l’ai dit, continuer' })).toBeInTheDocument()
  })
})
