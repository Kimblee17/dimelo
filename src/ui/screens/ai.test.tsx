import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeConnector } from '../../ai/fake'
import { createEngine, type Engine } from '../../app/engine'
import { loadContent } from '../../content'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo } from '../../storage/repo'
import { App } from '../App'
import { ExerciseCard } from '../exercises/ExerciseCard'
import { sceneLineItem } from './SceneScreen'
import { SettingsScreen } from './SettingsScreen'

let counter = 0
async function makeEngine(): Promise<Engine> {
  const repo = createRepo(openDb(`test-ai-ui-${Date.now()}-${counter++}`))
  return createEngine({ content: loadContent(), repo, srs: await createSrs() })
}

async function readyButton(name: string | RegExp) {
  const button = await screen.findByRole('button', { name })
  await waitFor(() => expect(button).toBeEnabled())
  return button
}

describe('Réglages — mode IA', () => {
  it('enregistre la clé, la teste, change de modèle et la supprime', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    render(<SettingsScreen engine={engine} onBack={vi.fn()} connectAi={fakeConnector()} />)
    await user.type(await screen.findByLabelText('Clé API Anthropic'), 'sk-ant-test-1234')
    await user.click(screen.getByRole('button', { name: 'Enregistrer la clé' }))
    expect(await screen.findByText('Clé enregistrée : ••••1234')).toBeInTheDocument()
    expect(await engine.apiKey()).toBe('sk-ant-test-1234')

    await user.click(screen.getByRole('button', { name: 'Tester la clé' }))
    expect(await screen.findByText('La clé fonctionne.')).toBeInTheDocument()
    expect(await screen.findByText(/Dépense estimée : .* depuis le/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Haiku 5.5/ }))
    await waitFor(async () => expect((await engine.getSettings()).aiModel).toBe('haiku'))

    await user.click(screen.getByRole('button', { name: 'Supprimer la clé' }))
    expect(await screen.findByLabelText('Clé API Anthropic')).toBeInTheDocument()
    expect(await engine.apiKey()).toBeUndefined()
  })

  it('test raté : message clair', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    await engine.setApiKey('sk-ant-mauvaise')
    render(<SettingsScreen engine={engine} onBack={vi.fn()} connectAi={fakeConnector({ failWith: 'badKey' })} />)
    await user.click(await screen.findByRole('button', { name: 'Tester la clé' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Clé refusée')
  })
})

describe('Conversation', () => {
  it('sans clé : pas de bouton de conversation sur la carte', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    render(<App engine={engine} connectAi={fakeConnector()} />)
    await user.click(await readyButton('Carte du voyage'))
    await screen.findAllByRole('listitem')
    expect(screen.queryByRole('button', { name: /Parler avec/ })).not.toBeInTheDocument()
  })

  it('de la carte au bilan : mission réussie, puis marquée sur la carte', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    await engine.setApiKey('sk-ant-test')
    await engine.discover('madrid:hola', new Date())
    render(<App engine={engine} connectAi={fakeConnector()} />)
    await user.click(await readyButton('Carte du voyage'))
    await user.click(await screen.findByRole('button', { name: 'Parler avec Carmen' }))
    await user.click(await readyButton('Commencer'))
    expect(screen.getByText('¡Hola, buenas tardes! ¿En qué puedo ayudarte?')).toBeInTheDocument()

    for (const line of ['Hola, me llamo Ana', 'Soy de Francia', '¿A qué hora es el desayuno?']) {
      await user.type(await screen.findByLabelText('Ta réplique'), line)
      await user.click(await readyButton('Envoyer'))
    }
    expect(await screen.findByRole('heading', { name: '¡Misión cumplida!' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mots bien employés' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Corrections' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retour à la carte' }))
    expect(await screen.findByText(/Mission réussie le/)).toBeInTheDocument()
    expect(await engine.getSettings()).toMatchObject({ aiSpend: expect.objectContaining({ usd: expect.any(Number) }) })
  })

  it('erreur réseau : message, la réplique revient dans le champ', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    await engine.setApiKey('sk-ant-test')
    render(<App engine={engine} connectAi={fakeConnector({ failWith: 'offline' })} />)
    await user.click(await readyButton('Carte du voyage'))
    await user.click(await screen.findByRole('button', { name: 'Parler avec Carmen' }))
    await user.click(await readyButton('Commencer'))
    await user.type(await screen.findByLabelText('Ta réplique'), 'Hola')
    await user.click(await readyButton('Envoyer'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Pas de connexion internet.')
    expect(screen.getByLabelText('Ta réplique')).toHaveValue('Hola')
    expect(within(screen.getByRole('list', { name: 'Conversation' })).getAllByRole('listitem')).toHaveLength(1)
    // « Terminer » sans échange : retour à la carte, sans bilan.
    await user.click(screen.getByRole('button', { name: 'Terminer' }))
    expect(await screen.findByRole('heading', { name: 'Le voyage' })).toBeInTheDocument()
  })
})

describe('Correction fine', () => {
  const scene = loadContent().scenesByStage.get('madrid')!
  const item = sceneLineItem(scene, 0)

  it('réponse incertaine jugée par l’IA : correction affichée, note sans boutons de jugement', async () => {
    const user = userEvent.setup()
    const onCheck = vi.fn().mockResolvedValue(2)
    const judge = vi.fn().mockResolvedValue({ verdict: 'acceptable', correction: 'Buenas tardes, tengo una reserva.', explicationFr: 'On dit « tengo ».' })
    render(<ExerciseCard item={item} exercise="situation" variant={0} onCheck={onCheck} onNext={vi.fn()} judge={judge} />)
    await user.type(screen.getByLabelText('Ta réponse en espagnol'), 'Hola, hay una reserva{Enter}')
    expect(await screen.findByText('Vérifié par l’IA')).toBeInTheDocument()
    expect(screen.getByText('On dit « tengo ».')).toBeInTheDocument()
    expect(onCheck).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'self-hard' }))
    expect(judge).toHaveBeenCalledWith(expect.objectContaining({ answer: 'Hola, hay una reserva', model: 'Buenas tardes, tengo una reserva.' }))
    expect(screen.queryByRole('button', { name: 'J’avais juste' })).not.toBeInTheDocument()
  })

  it('IA indisponible : l’utilisateur juge lui-même', async () => {
    const user = userEvent.setup()
    const onCheck = vi.fn().mockResolvedValue(3)
    const judge = vi.fn().mockRejectedValue(new Error('hors ligne'))
    render(<ExerciseCard item={item} exercise="situation" variant={0} onCheck={onCheck} onNext={vi.fn()} judge={judge} />)
    await user.type(screen.getByLabelText('Ta réponse en espagnol'), 'Hola, hay una reserva{Enter}')
    expect(await screen.findByText('L’IA n’a pas pu vérifier : juge toi-même.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'J’avais juste' }))
    expect(onCheck).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'self-good' }))
  })
})
