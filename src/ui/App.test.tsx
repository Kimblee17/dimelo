import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine } from '../app/engine'
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { SpeechError, type Listening, type Speech } from '../speech'
import { App } from './App'

let counter = 0
async function makeEngine() {
  const repo = createRepo(openDb(`test-app-${Date.now()}-${counter++}`))
  return createEngine({ content: loadContent(), repo, srs: await createSrs() })
}

async function startFromHome(user: ReturnType<typeof userEvent.setup>, label = 'Commencer la session') {
  const start = await screen.findByRole('button', { name: label })
  await waitFor(() => expect(start).toBeEnabled())
  await user.click(start)
}

/** Mots vus, lus dans le moteur : l'écran Aujourd'hui ne les affiche plus (redesign § 5.1). */
const introduced = async (engine: Engine) => (await engine.homeStats(new Date())).introduced

describe('App', () => {
  it('« Quitter » met la session en pause ; « Reprendre » repart de l’étape suivante', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    render(<App engine={engine} />)
    expect(await screen.findByRole('button', { name: 'Voir le voyage — étape 1, Madrid' })).toBeInTheDocument()
    await startFromHome(user)

    // Première étape : découverte de « hola ».
    expect(await screen.findByText('Nouveau')).toBeInTheDocument()
    expect(screen.getByText('hola')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /continuer/ }))
    await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1'))

    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    await startFromHome(user, 'Reprendre la session')
    expect(await introduced(engine)).toBe(1)

    // On reprend à la deuxième étape, pas sur « hola ».
    await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1'))
    expect(screen.queryByText('hola')).not.toBeInTheDocument()
  })

  it('« Quitter » pendant un enregistrement attend sa fin', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    let release = () => {}
    const slowEngine: Engine = {
      ...engine,
      discover: async (itemId, now) => {
        await new Promise<void>((resolve) => (release = resolve))
        await engine.discover(itemId, now)
      },
    }
    render(<App engine={slowEngine} />)
    await startFromHome(user)
    await user.click(await screen.findByRole('button', { name: /continuer/ }))
    // La découverte est en cours d'enregistrement : elle ne doit pas être perdue.
    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    release()
    await screen.findByRole('button', { name: 'Reprendre la session' })
    expect(await introduced(engine)).toBe(1)
  })

  it('session complète : découvertes, rappels, puis bilan', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    await startFromHome(user)

    for (let step = 0; step < 40 && !screen.queryByText('Session terminée'); step++) {
      const discover = screen.queryByRole('button', { name: /Je l’ai dit/ })
      if (discover) {
        await user.click(discover)
      } else if (screen.queryByRole('button', { name: 'Je ne sais pas' })) {
        // Rappel d'un mot découvert : on passe, la réponse est montrée.
        await user.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
        const next = await screen.findByRole('button', { name: 'Continuer' })
        await waitFor(() => expect(next).toBeEnabled())
        await user.click(next)
      }
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    expect(await screen.findByText('Session terminée')).toBeInTheDocument()
    expect(screen.getByText('Série lancée')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Mots bien installés' })).toBeInTheDocument()
    // Le détail est replié : on l'ouvre pour voir les mots.
    await user.click(screen.getByText(/À revoir \(\d+\)/))
    expect(screen.getByText('hola')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '¡Hasta mañana!' }))
    expect(await screen.findByText('1 jour')).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: /: fait$/ })).toBeInTheDocument()
  })

  it('« Quitter » sur la dernière carte, une fois répondue, affiche le bilan', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    await startFromHome(user)

    const bar = () => screen.getByRole('progressbar')
    const onLastStep = () => Number(bar().getAttribute('aria-valuenow')) === Number(bar().getAttribute('aria-valuemax')) - 1
    for (let step = 0; step < 40; step++) {
      const discover = screen.queryByRole('button', { name: /Je l’ai dit/ })
      if (discover) {
        await user.click(discover)
      } else if (screen.queryByRole('button', { name: 'Je ne sais pas' })) {
        await user.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
        const next = await screen.findByRole('button', { name: 'Continuer' })
        await waitFor(() => expect(next).toBeEnabled())
        if (onLastStep()) break
        await user.click(next)
      }
      await waitFor(() => expect(screen.queryByRole('progressbar') ?? screen.queryByText('Session terminée')).toBeTruthy())
    }

    // Dernière carte répondue : il n'y a plus rien à reprendre.
    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    expect(await screen.findByText('Session terminée')).toBeInTheDocument()
  })

  it('accueil : si la progression est illisible, « Réessayer » relance la lecture', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    let calls = 0
    const flaky: Engine = {
      ...engine,
      homeStats: (now) => (calls++ === 0 ? Promise.reject(new Error('IndexedDB')) : engine.homeStats(now)),
    }
    render(<App engine={flaky} />)
    await user.click(await screen.findByRole('button', { name: 'Réessayer' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Commencer la session' })).toBeEnabled())
  })

  it('accueil : sans rien à réviser, la session annonce des nouveautés', async () => {
    render(<App engine={await makeEngine()} />)
    expect(await screen.findByText(/^≈ \d+ min · rien à réviser, place aux nouveautés$/)).toBeInTheDocument()
  })

  it('réglages : la durée choisie s’affiche sur l’accueil', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    await user.click(await screen.findByRole('button', { name: 'Réglages' }))
    await user.click(await screen.findByRole('button', { name: '15 min' }))
    expect(await screen.findByText('Les prochaines sessions dureront environ 15 minutes.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(await screen.findByText(/≈ 15 min/)).toBeInTheDocument()
  })

  it('annonces : une seule à la fois, la plus importante ; la croix masque', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    const { unmount } = render(<App engine={engine} persistent={false} updateAvailable onUpdate={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('ta progression ne sera pas conservée')
    expect(screen.queryByText('Une nouvelle version est disponible.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Masquer' })).not.toBeInTheDocument()
    unmount()

    render(<App engine={engine} updateAvailable onUpdate={() => {}} />)
    expect(await screen.findByText('Une nouvelle version est disponible.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Masquer' }))
    // Le test de positionnement, proposé au premier lancement, prend la place libérée.
    expect(screen.queryByText('Une nouvelle version est disponible.')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Déjà un peu d’espagnol ?' })).toBeInTheDocument()
    // La session du jour reste toujours affichée.
    expect(screen.getByRole('button', { name: 'Commencer la session' })).toBeInTheDocument()
  })

  it('annonces : une annonce masquée le reste après un passage par un autre onglet', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} updateAvailable onUpdate={() => {}} />)
    expect(await screen.findByText('Une nouvelle version est disponible.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Masquer' }))
    await user.click(within(screen.getByRole('navigation', { name: 'Onglets' })).getByRole('button', { name: 'Voyage' }))
    expect(await screen.findByRole('heading', { name: 'Voyage' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('navigation', { name: 'Onglets' })).getByRole('button', { name: 'Aujourd’hui' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Commencer la session' })).toBeEnabled())
    expect(screen.queryByText('Une nouvelle version est disponible.')).not.toBeInTheDocument()
  })

  it('onglets : Voyage et Carnet ; la barre disparaît en session', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    const tabs = await screen.findByRole('navigation', { name: 'Onglets' })
    expect(within(tabs).getByRole('button', { name: 'Aujourd’hui' })).toHaveAttribute('aria-current', 'page')
    await user.click(within(tabs).getByRole('button', { name: 'Voyage' }))
    expect(await screen.findByRole('heading', { name: 'Voyage' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('navigation', { name: 'Onglets' })).getByRole('button', { name: 'Carnet' }))
    expect(await screen.findByRole('heading', { name: 'Mon carnet' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('navigation', { name: 'Onglets' })).getByRole('button', { name: 'Aujourd’hui' }))
    await startFromHome(user)
    expect(await screen.findByText('Nouveau')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Onglets' })).not.toBeInTheDocument()
  })

  it('bouton retour : des réglages vers l’accueil ; en session, comme « Quitter »', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Réglages' }))
    expect(await screen.findByRole('heading', { name: 'Réglages' })).toBeInTheDocument()
    window.history.back()
    expect(await screen.findByRole('heading', { name: '¡Hola!' })).toBeInTheDocument()

    await startFromHome(user)
    await user.click(await screen.findByRole('button', { name: /continuer/ }))
    await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1'))
    window.history.back()
    await startFromHome(user, 'Reprendre la session')
    expect(await introduced(engine)).toBe(1)
  })

  it('session à voix haute : le mot découvert est lu, la réponse dictée est enregistrée comme telle', async () => {
    const user = userEvent.setup()
    const repo = createRepo(openDb(`test-app-${Date.now()}-${counter++}`))
    const engine = createEngine({ content: loadContent(), repo, srs: await createSrs() })
    const said: string[] = []
    let hear: (alternatives: string[]) => void = () => {}
    const speech: Speech = {
      recognizer: {
        supported: true,
        listen: (): Listening => ({
          result: new Promise<string[]>((resolve) => (hear = resolve)),
          stop: () => {},
          cancel: () => {},
        }),
      },
      speaker: { ready: async () => true, speak: (text) => said.push(text), cancel: () => {} },
    }
    render(<App engine={engine} speech={speech} />)
    await startFromHome(user)

    expect(await screen.findByText('Nouveau')).toBeInTheDocument()
    await waitFor(() => expect(said).toContain('hola'))
    // Les découvertes de la rampe s'enchaînent, puis vient le premier rappel.
    while (screen.queryByText('Nouveau')) {
      const shown = screen.getByText('Nouveau').parentElement!.querySelector('.spanish')!.textContent!
      await user.click(screen.getByRole('button', { name: /continuer/ }))
      await waitFor(() => expect(screen.queryByText(shown)).not.toBeInTheDocument())
    }
    const prompt = await screen.findByRole('button', { name: 'Parler' })
    await user.click(prompt)
    hear(['no sé'])
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Entendu : « no sé »'))
    await waitFor(async () => expect((await repo.recentReviews(5)).map((r) => r.input)).toEqual(['voice']))
  })

  it('synthèse en erreur : la session démarre quand même, sans lecture', async () => {
    const user = userEvent.setup()
    const speak = vi.fn()
    const speech: Speech = {
      recognizer: { supported: false, listen: vi.fn() },
      speaker: { ready: () => Promise.reject(new Error('audio')), speak, cancel: () => {} },
    }
    render(<App engine={await makeEngine()} speech={speech} />)
    await startFromHome(user)
    expect(await screen.findByText('Nouveau')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(speak).not.toHaveBeenCalled()
  })

  it('micro refusé : les cartes suivantes de la session démarrent au clavier', async () => {
    const user = userEvent.setup()
    let listens = 0
    const speech: Speech = {
      recognizer: {
        supported: true,
        listen: (): Listening => {
          listens++
          return { result: Promise.reject(new SpeechError('denied')), stop: () => {}, cancel: () => {} }
        },
      },
      speaker: { ready: async () => false, speak: () => {}, cancel: () => {} },
    }
    render(<App engine={await makeEngine()} speech={speech} />)
    await startFromHome(user)

    // Les découvertes de la rampe s'enchaînent, puis vient le premier rappel, à voix haute.
    await screen.findByRole('button', { name: /Je l’ai dit/ })
    for (let step = 0; step < 40 && !screen.queryByRole('button', { name: 'Parler' }); step++) {
      const discover = screen.queryByRole('button', { name: /Je l’ai dit/ })
      if (discover) await user.click(discover)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    await user.click(screen.getByRole('button', { name: 'Parler' }))
    expect(await screen.findByText(/Micro non autorisé/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    const next = await screen.findByRole('button', { name: 'Continuer' })
    await waitFor(() => expect(next).toBeEnabled())
    await user.click(next)

    // Carte d'exercice suivante : directement au clavier, la voix reste proposée.
    for (let step = 0; step < 40 && !screen.queryByLabelText('Ta réponse en espagnol'); step++) {
      const discover = screen.queryByRole('button', { name: /Je l’ai dit/ })
      if (discover) await user.click(discover)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    expect(screen.getByLabelText('Ta réponse en espagnol')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Parler' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Répondre à voix haute' })).toBeInTheDocument()
    expect(listens).toBe(1)
  })
})
