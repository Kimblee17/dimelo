import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeConnector } from '../../ai/fake'
import { AiError, type AiConnector, type Conversation, type DebriefResult, type TurnResult } from '../../ai/types'
import { createEngine, type Engine } from '../../app/engine'
import { loadContent } from '../../content'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo } from '../../storage/repo'
import { App } from '../App'
import { AI_ERRORS } from '../useAi'
import { ExerciseCard, JUDGE_WAIT_MS } from '../exercises/ExerciseCard'
import { sceneLineItem } from './SceneScreen'
import { SettingsScreen } from './SettingsScreen'

let counter = 0
async function makeEngineWithRepo() {
  const repo = createRepo(openDb(`test-ai-ui-${Date.now()}-${counter++}`))
  return { repo, engine: createEngine({ content: loadContent(), repo, srs: await createSrs() }) }
}
const makeEngine = async (): Promise<Engine> => (await makeEngineWithRepo()).engine

async function readyButton(name: string | RegExp) {
  const button = await screen.findByRole('button', { name })
  await waitFor(() => expect(button).toBeEnabled())
  return button
}

/** IA scriptée : `send` et `debrief` fournis par le test. */
function scripted(send: Conversation['send'], debrief?: Conversation['debrief']): AiConnector {
  const emptyDebrief: DebriefResult = { used: [], missed: [], corrections: [] }
  return () => ({
    test: async () => {},
    judge: async () => ({ verdict: 'correct' }),
    converse: () => ({ send, debrief: debrief ?? (async () => emptyDebrief) }),
  })
}

const turn = (over: Partial<TurnResult> = {}): TurnResult => ({ replyEs: 'Vale.', stepsDone: [], missionComplete: false, ...over })

/** De l'accueil au début de la conversation avec Carmen (Madrid). */
async function openMission(connectAi: AiConnector, prepare?: (engine: Engine) => Promise<void>) {
  const user = userEvent.setup()
  const { engine, repo } = await makeEngineWithRepo()
  await engine.setApiKey('sk-ant-test')
  await prepare?.(engine)
  render(<App engine={engine} connectAi={connectAi} />)
  await user.click(await readyButton('Carte du voyage'))
  await user.click(await screen.findByRole('button', { name: 'Parler avec Carmen' }))
  await user.click(await readyButton('Commencer'))
  const say = async (line: string) => {
    await user.type(await screen.findByLabelText('Ta réplique'), line)
    await user.click(await readyButton('Envoyer'))
  }
  return { user, engine, repo, say }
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

  it('test raté : message et détail de l’API sous les boutons du mode IA', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    await engine.setApiKey('sk-ant-test')
    const failing: AiConnector = () => ({
      test: () => Promise.reject(new AiError('unavailable', '400 unknown beta')),
      judge: () => Promise.reject(new AiError('unavailable')),
      converse: () => ({ send: () => Promise.reject(new AiError('unavailable')), debrief: () => Promise.reject(new AiError('unavailable')) }),
    })
    render(<SettingsScreen engine={engine} onBack={vi.fn()} connectAi={failing} />)
    expect(await screen.findByText(/Teste la clé avec Opus/)).toBeInTheDocument()
    await user.click(await readyButton('Tester la clé'))
    const section = screen.getByRole('heading', { name: 'Mode IA' }).closest('section')!
    const alert = await within(section).findByRole('alert')
    expect(alert).toHaveTextContent(AI_ERRORS.unavailable)
    expect(alert).toHaveTextContent('400 unknown beta')
    await user.click(await readyButton(/Haiku 5.5/))
    expect(await within(section).findByRole('status')).toHaveTextContent('Modèle choisi')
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

describe('Conversation — fins et attentes', () => {
  it(`fin automatique après 10 répliques ; réponse annoncée ; le champ garde le focus`, async () => {
    const send = vi.fn(async () => turn())
    const { say } = await openMission(scripted(send))
    await say('Hola')
    expect(screen.getByText('Carmen : Vale.')).toBeInTheDocument()
    expect(screen.getByLabelText('Ta réplique')).toHaveFocus()
    for (let i = 2; i <= 10; i++) await say(`Frase ${i}`)
    expect(await screen.findByRole('heading', { name: 'Mission pas encore réussie' })).toBeInTheDocument()
    expect(send).toHaveBeenCalledTimes(10)
  })

  it('bilan raté : bilan local, mission tout de même marquée, révisions inchangées', async () => {
    const send = vi.fn(async () => turn({ stepsDone: ['saludar', 'origen', 'desayuno'], missionComplete: true }))
    const debrief = vi.fn(() => Promise.reject(new AiError('unavailable')))
    const { engine, repo, say } = await openMission(scripted(send, debrief), (e) => e.discover('madrid:hola', new Date()))
    const before = await repo.getState('madrid:hola')
    await say('Hola, soy Ana')
    expect(await screen.findByRole('heading', { name: '¡Misión cumplida!' })).toBeInTheDocument()
    expect(screen.getByText(/Le bilan détaillé n’a pas pu être préparé/)).toBeInTheDocument()
    await waitFor(async () => expect((await engine.missions())[0].doneAt).toBeDefined())
    expect(await repo.getState('madrid:hola')).toEqual(before)
  })

  it('refus de l’IA, puis « Terminer » : bilan', async () => {
    const send = vi.fn().mockResolvedValueOnce(turn()).mockRejectedValueOnce(new AiError('refusal'))
    const { user, say } = await openMission(scripted(send))
    await say('Hola')
    await say('Algo raro')
    expect(await screen.findByRole('alert')).toHaveTextContent(AI_ERRORS.refusal)
    await user.click(await readyButton('Terminer'))
    expect(await screen.findByRole('heading', { name: 'Mission pas encore réussie' })).toBeInTheDocument()
  })

  it('« Terminer » pendant l’attente : envoi annulé, bilan sans la réplique en attente', async () => {
    let signal: AbortSignal | undefined
    const send = vi
      .fn<Conversation['send']>()
      .mockResolvedValueOnce(turn())
      .mockImplementationOnce((_text, s) => {
        signal = s
        return new Promise(() => {})
      })
    const debrief = vi.fn<Conversation['debrief']>(async () => ({ used: [], missed: [], corrections: [] }))
    const { user, say } = await openMission(scripted(send, debrief))
    await say('Hola')
    await say('Soy de Francia')
    expect(await screen.findByText('Carmen écrit…')).toBeInTheDocument()
    await user.click(await readyButton('Terminer'))
    expect(await screen.findByRole('heading', { name: 'Mission pas encore réussie' })).toBeInTheDocument()
    expect(signal?.aborted).toBe(true)
    expect(debrief.mock.calls[0][0].map((line) => line.text)).toEqual(['¡Hola, buenas tardes! ¿En qué puedo ayudarte?', 'Hola', 'Vale.'])
  })

  it('« Passer le bilan » : bilan local, mission réussie enregistrée', async () => {
    let signal: AbortSignal | undefined
    const send = vi.fn(async () => turn({ stepsDone: ['saludar', 'origen', 'desayuno'], missionComplete: true }))
    const debrief = vi.fn<Conversation['debrief']>((_lines, s) => {
      signal = s
      return new Promise(() => {})
    })
    const { user, engine, say } = await openMission(scripted(send, debrief))
    await say('Hola')
    expect(await screen.findByRole('status')).toHaveTextContent('Bilan en préparation…')
    await user.click(await readyButton('Passer le bilan'))
    expect(await screen.findByRole('heading', { name: '¡Misión cumplida!' })).toBeInTheDocument()
    expect(screen.getByText(/Le bilan détaillé n’a pas pu être préparé/)).toBeInTheDocument()
    expect(signal?.aborted).toBe(true)
    await waitFor(async () => expect((await engine.missions())[0].doneAt).toBeDefined())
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
    expect(judge).toHaveBeenCalledWith(
      expect.objectContaining({ answer: 'Hola, hay una reserva', model: 'Buenas tardes, tengo una reserva.', keywords: expect.any(Array) }),
      expect.any(AbortSignal),
    )
    expect(screen.queryByRole('button', { name: 'J’avais juste' })).not.toBeInTheDocument()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('délai dépassé : requête annulée, l’utilisateur juge lui-même', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    let signal: AbortSignal | undefined
    const judge = vi.fn((_request, s?: AbortSignal) => {
      signal = s
      return new Promise<never>(() => {})
    })
    render(<ExerciseCard item={item} exercise="situation" variant={0} onCheck={vi.fn()} onNext={vi.fn()} judge={judge} />)
    await user.type(screen.getByLabelText('Ta réponse en espagnol'), 'Hola, hay una reserva{Enter}')
    expect(screen.queryByText('L’IA n’a pas pu vérifier : juge toi-même.')).not.toBeInTheDocument()
    await act(async () => {
      vi.advanceTimersByTime(JUDGE_WAIT_MS)
    })
    expect(await screen.findByText('L’IA n’a pas pu vérifier : juge toi-même.')).toBeInTheDocument()
    expect(signal?.aborted).toBe(true)
  })

  it('carte quittée pendant la vérification : requête annulée, aucune note', async () => {
    const user = userEvent.setup()
    const onCheck = vi.fn().mockResolvedValue(3)
    let signal: AbortSignal | undefined
    let resolve: (value: { verdict: 'correct' }) => void = () => {}
    const judge = vi.fn((_request, s?: AbortSignal) => {
      signal = s
      return new Promise<{ verdict: 'correct' }>((r) => (resolve = r))
    })
    const { unmount } = render(<ExerciseCard item={item} exercise="situation" variant={0} onCheck={onCheck} onNext={vi.fn()} judge={judge} />)
    await user.type(screen.getByLabelText('Ta réponse en espagnol'), 'Hola, hay una reserva{Enter}')
    await waitFor(() => expect(judge).toHaveBeenCalled())
    unmount()
    expect(signal?.aborted).toBe(true)
    resolve({ verdict: 'correct' })
    await act(async () => {})
    expect(onCheck).not.toHaveBeenCalled()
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
