import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine } from '../app/engine'
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { App } from './App'

let counter = 0
async function makeEngine() {
  const repo = createRepo(openDb(`test-app-${Date.now()}-${counter++}`))
  return createEngine({ content: loadContent(), repo, srs: await createSrs() })
}

describe('App', () => {
  it('accueil → session (découverte puis rappel) → bilan → accueil', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)

    expect(await screen.findByText('Madrid — La llegada')).toBeInTheDocument()
    const start = screen.getByRole('button', { name: 'Commencer la session' })
    await waitFor(() => expect(start).toBeEnabled())
    await user.click(start)

    // Première étape : découverte de « hola ».
    expect(await screen.findByText('Nouveau')).toBeInTheDocument()
    expect(screen.getByText('hola')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /continuer/ }))

    // Deuxième étape : une autre découverte (pas encore de révision).
    await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1'))
    expect(screen.getByText('Nouveau')).toBeInTheDocument()
    expect(screen.queryByText('hola')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    expect(await screen.findByText('Session terminée')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    expect(await screen.findByText('Madrid — La llegada')).toBeInTheDocument()
    // « hola » a été découvert : il compte comme mot vu.
    await waitFor(() => expect(screen.getByText('mots vus').previousSibling).toHaveTextContent('1'))
  })

  it('« Quitter » pendant un enregistrement attend sa fin puis termine la session', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    let release = () => {}
    const slowEngine = {
      ...engine,
      discover: async (itemId: string, now: Date) => {
        await new Promise<void>((resolve) => (release = resolve))
        await engine.discover(itemId, now)
      },
    }
    render(<App engine={slowEngine} />)

    const start = await screen.findByRole('button', { name: 'Commencer la session' })
    await waitFor(() => expect(start).toBeEnabled())
    await user.click(start)
    await user.click(await screen.findByRole('button', { name: /continuer/ }))
    // La découverte est en cours d'enregistrement : « Quitter » ne doit pas être perdu.
    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    release()

    expect(await screen.findByText('Session terminée')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    await waitFor(() => expect(screen.getByText('mots vus').previousSibling).toHaveTextContent('1'))
  })

  it('affiche la bannière de mise à jour quand une version est prête', async () => {
    render(<App engine={await makeEngine()} updateAvailable onUpdate={() => {}} />)
    expect(await screen.findByText('Une nouvelle version est disponible.')).toBeInTheDocument()
  })
})
