import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine, type SessionSummary } from '../../app/engine'
import type { ScoredChallenge } from '../../challenges/rotation'
import { loadContent } from '../../content'
import { conjugated } from '../../content/verbs'
import type { SessionStep } from '../../session/compose'
import { SpeechError, type Listening, type SpeechFailure } from '../../speech'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo, type Repo } from '../../storage/repo'
import { DoneScreen } from '../screens/DoneScreen'
import { SessionScreen } from '../screens/SessionScreen'
import type { VoiceTools } from '../useVoice'
import { BurstChallenge } from './BurstChallenge'
import { ChallengeStep } from './ChallengeStep'

/** Bouton trouvé puis actif : « Continuer » reste désactivé tant que la réponse n'est pas notée. */
async function readyButton(name: string) {
  const button = await screen.findByRole('button', { name })
  await waitFor(() => expect(button).toBeEnabled())
  return button
}


let counter = 0
async function makeEngine(): Promise<{ engine: Engine; repo: Repo }> {
  const repo = createRepo(openDb(`test-challenges-${Date.now()}-${counter++}`))
  return { engine: createEngine({ content: loadContent(), repo, srs: await createSrs() }), repo }
}
const t0 = new Date('2026-12-01T09:00:00Z')
const keyboard: VoiceTools = { loaded: true, voiceBlocked: false, onVoiceFailure: () => {} }

/** Écoute factice : le test décide de ce qui est entendu, ou de l'échec. */
function fakeListening() {
  let resolve!: (alternatives: string[]) => void
  let reject!: (error: SpeechError) => void
  const result = new Promise<string[]>((res, rej) => {
    resolve = res
    reject = rej
  })
  const listening: Listening = { result, stop: vi.fn(), cancel: vi.fn(() => reject(new SpeechError('aborted'))) }
  return {
    listen: vi.fn(() => listening),
    hear: (...alternatives: string[]) => resolve(alternatives),
    fail: (reason: SpeechFailure) => reject(new SpeechError(reason)),
  }
}

describe('BurstChallenge', () => {
  const words = [
    { itemId: 'madre', answers: ['la madre'] },
    { itemId: 'padre', answers: ['el padre'] },
  ]
  const labelOf = (id: string) => (id === 'madre' ? 'la madre' : 'el padre')

  it('compte les mots justes, signale les répétitions et les mots hors thème, s’arrête à 45 s', async () => {
    const user = userEvent.setup()
    let now = 1_000
    const onEnd = vi.fn()
    render(<BurstChallenge words={words} labelOf={labelOf} onEnd={onEnd} clock={() => now} />)
    expect(screen.getByRole('timer')).toHaveTextContent('45 s')
    const input = screen.getByLabelText('Un mot du thème, en espagnol')
    await user.type(input, 'madre{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('+1 : la madre')
    expect(screen.getByText('1 mot')).toBeInTheDocument()
    expect(input).toHaveValue('')
    await user.type(input, 'La madre{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('Déjà dit : la madre')
    await user.type(input, 'perro{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('« perro » : pas trouvé dans ce thème')
    expect(screen.getByRole('list', { name: 'Mots trouvés' })).toHaveTextContent('la madre')

    now = 46_000
    await waitFor(() => expect(onEnd).toHaveBeenCalledWith(['madre']))
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('« Valider » garde le clavier ouvert ; seul le mot espagnol est marqué en espagnol', async () => {
    const user = userEvent.setup()
    render(<BurstChallenge words={words} labelOf={labelOf} onEnd={vi.fn()} clock={() => 1_000} />)
    const input = screen.getByLabelText('Un mot du thème, en espagnol')
    await user.type(input, 'madre')
    await user.click(screen.getByRole('button', { name: 'Valider' }))
    expect(screen.getByRole('status')).toHaveTextContent('+1 : la madre')
    expect(input).toHaveFocus()
    const status = screen.getByRole('status')
    expect(status.querySelector('[lang="es"]')).toHaveTextContent(/^la madre$/)
    expect(status.querySelectorAll('[lang]')).toHaveLength(1)
    await user.type(input, 'perro{Enter}')
    expect(screen.getByRole('status').querySelector('[lang="es"]')).toHaveTextContent(/^perro$/)
  })

  it('à voix haute : chaque écoute donne un mot ; un échec durable repasse au clavier', async () => {
    const user = userEvent.setup()
    const voice = fakeListening()
    const onVoiceFailure = vi.fn()
    render(<BurstChallenge words={words} labelOf={labelOf} onEnd={vi.fn()} listen={voice.listen} onVoiceFailure={onVoiceFailure} />)
    await user.click(screen.getByRole('button', { name: 'Dire un mot' }))
    voice.hear('el padre', 'el madre')
    // Le mot est dans son propre élément (lang="es") : on lit le texte de tout le retour.
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('+1 : el padre'))

    const next = fakeListening()
    voice.listen.mockImplementation(next.listen)
    await user.click(screen.getByRole('button', { name: 'Dire un mot' }))
    next.fail('denied')
    expect(await screen.findByLabelText('Un mot du thème, en espagnol')).toBeInTheDocument()
    expect(screen.getByText(/continue au clavier/)).toBeInTheDocument()
    expect(onVoiceFailure).toHaveBeenCalledWith('denied')
  })
})

describe('ChallengeStep', () => {
  it('rafale : présentation du thème, mots manqués, premier essai enregistré comme record', async () => {
    const user = userEvent.setup()
    const { engine, repo } = await makeEngine()
    const famille = engine.content.items.filter((i) => i.kind === 'word' && i.tags.includes('famille'))
    const challenge: ScoredChallenge = { kind: 'burst', tag: 'famille', itemIds: famille.map((i) => i.id), known: famille.slice(0, 3).map((i) => i.id) }
    let now = 0
    const onDone = vi.fn()
    render(<ChallengeStep engine={engine} sessionId="s" challenge={challenge} voice={keyboard} onDone={onDone} clock={() => now} now={() => t0} />)
    expect(screen.getByRole('heading', { name: 'Rafale' })).toBeInTheDocument()
    expect(screen.getByText('La famille')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'C’est parti' }))
    await user.type(screen.getByLabelText('Un mot du thème, en espagnol'), `${famille[0].es}{Enter}`)
    now = 45_000
    expect(await screen.findByRole('heading', { name: '1 mot' })).toBeInTheDocument()
    expect(screen.getByText('Premier essai : c’est ton record.')).toBeInTheDocument()
    expect(screen.getByText(`${famille[1].es}, ${famille[2].es}`)).toBeInTheDocument()
    expect(await repo.getChallengeRecord('burst:famille')).toMatchObject({ best: 1 })
    await user.click(screen.getByRole('button', { name: 'Voir le bilan' }))
    expect(onDone).toHaveBeenCalled()
  })

  it('nouveau record : l’ancien est rappelé, avec la tendance des derniers essais', async () => {
    const user = userEvent.setup()
    const { engine, repo } = await makeEngine()
    await repo.putChallengeRecord({ key: 'burst:famille', best: 0, history: [{ at: '2026-11-30T09:00:00Z', score: 0 }] })
    const famille = engine.content.items.filter((i) => i.kind === 'word' && i.tags.includes('famille'))
    const challenge: ScoredChallenge = { kind: 'burst', tag: 'famille', itemIds: famille.map((i) => i.id), known: [] }
    let now = 0
    render(<ChallengeStep engine={engine} sessionId="s" challenge={challenge} voice={keyboard} onDone={vi.fn()} clock={() => now} now={() => t0} />)
    await user.click(screen.getByRole('button', { name: 'C’est parti' }))
    await user.type(screen.getByLabelText('Un mot du thème, en espagnol'), `${famille[0].es}{Enter}`)
    now = 45_000
    expect(await screen.findByText('Nouveau record ! L’ancien était de 0.')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Scores : 0, 1' })).toBeInTheDocument()
  })

  it('« Passer le défi » : rien n’est enregistré', async () => {
    const user = userEvent.setup()
    const { engine, repo } = await makeEngine()
    const onDone = vi.fn()
    render(<ChallengeStep engine={engine} sessionId="s" challenge={{ kind: 'conjugation', forms: [] }} voice={keyboard} onDone={onDone} />)
    await user.click(screen.getByRole('button', { name: 'Passer le défi' }))
    expect(onDone).toHaveBeenCalled()
    expect(await repo.allChallengeRecords()).toEqual([])
  })

  it('rafale sans mot (contenu retiré) : défi indisponible, on passe au bilan', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const onDone = vi.fn()
    const challenge: ScoredChallenge = { kind: 'burst', tag: 'famille', itemIds: ['retire:mot'], known: [] }
    render(<ChallengeStep engine={engine} sessionId="s" challenge={challenge} voice={keyboard} onDone={onDone} />)
    await user.click(screen.getByRole('button', { name: 'C’est parti' }))
    expect(screen.getByRole('heading', { name: 'Défi indisponible' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voir le bilan' }))
    expect(onDone).toHaveBeenCalled()
  })

  it('contre-la-montre : combo à la 3e forme juste, score en points', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const challenge: ScoredChallenge = {
      kind: 'conjugation',
      forms: [
        { itemId: 'verb:ser:presente', person: 0 },
        { itemId: 'verb:tener:presente', person: 1 },
        { itemId: 'verb:estar:presente', person: 3 },
      ],
    }
    render(<ChallengeStep engine={engine} sessionId="s" challenge={challenge} voice={keyboard} onDone={vi.fn()} now={() => t0} />)
    expect(screen.getByText(/3 formes à conjuguer/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'C’est parti' }))
    for (const [i, form] of challenge.forms.entries()) {
      expect(screen.getByText(`Forme ${i + 1} / 3`)).toBeInTheDocument()
      const verb = engine.content.verbsById.get(form.itemId.split(':')[1])!
      await user.type(screen.getByLabelText('Ta réponse en espagnol'), `${conjugated(verb, 'presente', form.person).form}{Enter}`)
      const next = await screen.findByRole('button', { name: 'Continuer' })
      if (i === 2) expect(screen.getByText('Combo ×2')).toBeInTheDocument()
      await user.click(next)
    }
    // 3 formes juste et rapides : (10 + 10 + 20) points, plus le bonus de temps.
    const heading = await screen.findByRole('heading', { name: /points$/ })
    expect(Number(heading.textContent!.split(' ')[0])).toBeGreaterThanOrEqual(40)
  })

  it('scène express : 4 répliques justes à temps, score enregistré par scène', async () => {
    const user = userEvent.setup()
    const { engine, repo } = await makeEngine()
    render(<ChallengeStep engine={engine} sessionId="s" challenge={{ kind: 'express', stageId: 'madrid' }} voice={keyboard} onDone={vi.fn()} now={() => t0} />)
    expect(screen.getByRole('heading', { name: 'Scène express' })).toBeInTheDocument()
    expect(screen.getByText('Llegada al hotel')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'C’est parti' }))
    for (const line of engine.content.scenesByStage.get('madrid')!.lines) {
      await user.type(await screen.findByLabelText('Ta réponse en espagnol'), `${line.modelEs}{Enter}`)
      await user.click(await readyButton('Continuer'))
    }
    const heading = await screen.findByRole('heading', { name: /points$/ })
    const score = Number(heading.textContent!.split(' ')[0])
    expect(score).toBeGreaterThanOrEqual(40)
    expect(await repo.getChallengeRecord('express:madrid')).toMatchObject({ best: score })
  })
})

describe('défi dans la session', () => {
  /** Session réelle dont les étapes sont remplacées par `steps`. */
  async function sessionWith(steps: SessionStep[]) {
    const { engine } = await makeEngine()
    const started = await engine.startSession(t0)
    const stubbed: Engine = { ...engine, startSession: async () => ({ ...started, steps, index: 0 }) }
    return stubbed
  }

  it('le défi passé, la session se termine sur le bilan', async () => {
    const user = userEvent.setup()
    const engine = await sessionWith([{ kind: 'challenge', challenge: { kind: 'express', stageId: 'madrid' } }])
    const onFinish = vi.fn()
    render(<SessionScreen engine={engine} onFinish={onFinish} onPause={vi.fn()} now={() => t0} />)
    expect(await screen.findByRole('heading', { name: 'Scène express' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Passer le défi' }))
    await waitFor(() => expect(onFinish).toHaveBeenCalled())
  })

  it('scène d’étape comme défi du jour : elle se joue, puis « Voir le bilan »', async () => {
    const user = userEvent.setup()
    const engine = await sessionWith([{ kind: 'challenge', challenge: { kind: 'scene', stageId: 'madrid' } }])
    const onFinish = vi.fn()
    render(<SessionScreen engine={engine} onFinish={onFinish} onPause={vi.fn()} now={() => t0} />)
    expect(await screen.findByRole('heading', { name: 'Llegada al hotel' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Commencer' }))
    for (const line of engine.content.scenesByStage.get('madrid')!.lines) {
      await user.type(await screen.findByLabelText('Ta réponse en espagnol'), `${line.modelEs}{Enter}`)
      await user.click(await readyButton('Continuer'))
    }
    await user.click(await screen.findByRole('button', { name: 'Voir le bilan' }))
    await waitFor(() => expect(onFinish).toHaveBeenCalled())
    expect((await engine.journey()).current.stage.id).toBe('toledo')
  })
})

describe('bilan', () => {
  it('rappelle le défi du jour et son score', () => {
    const summary: SessionSummary = {
      done: 10,
      correct: 8,
      successRate: 0.8,
      newCount: 2,
      activeMs: 300_000,
      succeeded: [],
      toReview: [],
      dueTomorrow: 3,
      streak: 2,
      challenge: { kind: 'burst', label: 'Rafale · La famille', score: 7 },
      stage: { city: 'Toledo', order: 2, itemCount: 40, readyBefore: 10, readyAfter: 13, sceneAvailable: false },
    }
    render(<DoneScreen summary={summary} onHome={vi.fn()} />)
    expect(screen.getByText('Défi du jour : Rafale · La famille — 7 mots')).toBeInTheDocument()
    // Ce qui a avancé : la série et les mots installés pendant la session.
    expect(screen.getByText('2 jours d’affilée')).toBeInTheDocument()
    expect(screen.getByText('+3 mots bien installés')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Mots bien installés' })).toHaveAttribute('aria-valuenow', '13')
  })

  it('sans gain : le compte des mots installés s’accorde au singulier', () => {
    const base: SessionSummary = {
      done: 3,
      correct: 1,
      successRate: 0.33,
      newCount: 0,
      activeMs: 60_000,
      succeeded: [],
      toReview: [],
      dueTomorrow: 0,
      streak: 1,
      stage: { city: 'Toledo', order: 2, itemCount: 30, readyBefore: 1, readyAfter: 1, sceneAvailable: false },
    }
    const { unmount } = render(<DoneScreen summary={base} onHome={vi.fn()} />)
    expect(screen.getByText('1 mot sur 30 bien installé')).toBeInTheDocument()
    unmount()
    render(<DoneScreen summary={{ ...base, stage: { ...base.stage, readyBefore: 0, readyAfter: 0 } }} onHome={vi.fn()} />)
    expect(screen.getByText('0 mot sur 30 bien installé')).toBeInTheDocument()
  })
})
