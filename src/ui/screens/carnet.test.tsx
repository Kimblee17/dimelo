import { describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine } from '../../app/engine'
import { loadContent } from '../../content'
import { CARNET_ID } from '../../content/carnet'
import type { Content, Item } from '../../content/types'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo } from '../../storage/repo'
import { App } from '../App'
import { CarnetScreen } from './CarnetScreen'

let counter = 0

const imported: Item = {
  id: 'anki:casa',
  kind: 'word',
  es: 'la ventana',
  fr: 'la fenêtre',
  accept: [],
  gender: 'f',
  level: 'A1',
  stageId: CARNET_ID,
  tags: [],
  source: 'anki',
  cloze: [{ es: 'Abre la ___.', fr: 'Ouvre la fenêtre.', answer: 'ventana' }],
}

async function makeEngine(): Promise<Engine> {
  const base = loadContent()
  const items = [...base.items.filter((item) => item.stageId !== CARNET_ID), imported]
  const content: Content = { ...base, items, itemsById: new Map(items.map((item) => [item.id, item])) }
  return createEngine({ content, repo: createRepo(openDb(`test-carnet-ui-${Date.now()}-${counter++}`)), srs: await createSrs() })
}

describe('écran Mon carnet', () => {
  it('s’ouvre depuis l’accueil et liste les mots importés', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    await user.click(await screen.findByRole('button', { name: 'Mon carnet' }))
    expect(await screen.findByRole('heading', { name: 'Mon carnet' })).toBeInTheDocument()
    expect(await screen.findByText('la ventana')).toBeInTheDocument()
    expect(screen.getByText('1 mots, dont 0 ajouté par toi.')).toBeInTheDocument()
  })

  it('ajoute un mot avec une phrase d’exemple, puis le modifie et le supprime', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    render(<CarnetScreen engine={engine} onBack={() => {}} />)
    await user.click(await screen.findByRole('button', { name: 'Ajouter un mot' }))
    await user.type(screen.getByLabelText('En espagnol'), 'el gato')
    await user.type(screen.getByLabelText('En français'), 'le chat')
    await user.type(screen.getByLabelText(/Phrase d’exemple/), 'Mi casa')
    expect(screen.getByText(/ne contient pas le mot/)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Phrase d’exemple/), ' tiene un gato.')
    expect(screen.getByText(/aussi révisé en phrase à trous/)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/Thème/), 'Les sentiments')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('« el gato » est ajouté à ton carnet.')).toBeInTheDocument()
    const added = (await engine.carnet()).find((entry) => entry.mine)!
    expect(added.item).toMatchObject({ es: 'el gato', fr: 'le chat', gender: 'm', level: 'A2', tags: ['sentiments'] })
    expect(added.item.cloze?.[0].es).toBe('Mi casa tiene un ___.')

    await user.click(screen.getByRole('button', { name: 'Modifier el gato' }))
    expect(screen.getByLabelText(/Phrase d’exemple/)).toHaveValue('Mi casa tiene un gato.')
    const fr = screen.getByLabelText('En français')
    await user.clear(fr)
    await user.type(fr, 'le chat (animal)')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('le chat (animal)')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Modifier el gato' }))
    await user.click(screen.getByRole('button', { name: 'Supprimer ce mot' }))
    await user.click(screen.getByRole('button', { name: /Confirmer : supprimer/ }))
    expect(await screen.findByText('« el gato » est supprimé.')).toBeInTheDocument()
    expect((await engine.carnet()).some((entry) => entry.mine)).toBe(false)
  })

  it('met de côté un mot importé, le retrouve dans le filtre, puis le reprend', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    render(<CarnetScreen engine={engine} onBack={() => {}} />)
    await user.click(await screen.findByRole('button', { name: 'Mettre de côté la ventana' }))
    expect(await screen.findByText('« la ventana » est mis de côté.')).toBeInTheDocument()
    expect(screen.queryByText('la ventana')).not.toBeInTheDocument()
    // Annuler reprend le mot tout de suite.
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(await screen.findByText('la ventana')).toBeInTheDocument()
    expect(await screen.findByText('« la ventana » est repris.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mettre de côté la ventana' }))
    await waitFor(() => expect(screen.queryByText('la ventana')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'De côté' }))
    const list = await screen.findByRole('list')
    expect(within(list).getByText('la ventana')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reprendre la ventana' }))
    await waitFor(async () => expect((await engine.carnet())[0].status).toBe('new'))
  })

  it('cherche sans tenir compte des accents, en espagnol comme en français', async () => {
    const user = userEvent.setup()
    render(<CarnetScreen engine={await makeEngine()} onBack={() => {}} />)
    await screen.findByText('la ventana')
    const search = screen.getByRole('searchbox', { name: 'Chercher un mot' })
    await user.type(search, 'fenetre')
    expect(screen.getByText('la ventana')).toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'perro')
    expect(screen.getByText('Aucun mot ici.')).toBeInTheDocument()
  })
})
