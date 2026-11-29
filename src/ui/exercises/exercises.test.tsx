import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Item } from '../../content/types'
import { ExerciseCard } from './ExerciseCard'
import { DiscoverCard } from './DiscoverCard'

const billete: Item = {
  id: 'madrid:el-billete',
  kind: 'word',
  es: 'el billete',
  fr: 'le billet',
  gender: 'm',
  accept: [],
  level: 'A1',
  stageId: 'madrid',
  tags: ['aeroport'],
  source: 'core',
  cloze: [{ es: '¿Tienes el ___ de avión?', fr: 'Tu as le billet d’avion ?', answer: 'billete' }],
}

const habitacion: Item = { ...billete, id: 'madrid:la-habitacion', es: 'la habitación', fr: 'la chambre', gender: 'f' }

/** Horloge factice : 1 000 ms au montage, puis 4 000 ms à la validation. */
function fakeClock() {
  const times = [1000, 4000]
  return () => times.shift() ?? 4000
}

describe('ExerciseCard — mot', () => {
  it('réponse juste : retour positif, puis résultat transmis', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="word" onDone={onDone} clock={fakeClock()} />)
    expect(screen.getByText('le billet')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'el billete{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('¡Correcto!')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone).toHaveBeenCalledWith({ outcome: 'exact', ms: 3000, hint: 0 })
  })

  it('accent oublié : juste, avec la remarque et la bonne orthographe', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={habitacion} exercise="word" onDone={onDone} />)
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'la habitacion{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('Attention aux accents.')
    expect(screen.getByRole('status')).toHaveTextContent('la habitación')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].outcome).toBe('accent')
  })

  it('indice : article puis premières lettres, niveau transmis', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="word" onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    expect(screen.getByText('Indice : el b…')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'el billete{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].hint).toBe(1)
  })

  it('« Je ne sais pas » : affiche la réponse et transmet skipped', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="word" onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    expect(screen.getByRole('status')).toHaveTextContent('Pas tout à fait')
    expect(screen.getByRole('status')).toHaveTextContent('el billete')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].outcome).toBe('skipped')
  })

  it('les touches d’accent s’insèrent dans la réponse', async () => {
    render(<ExerciseCard item={habitacion} exercise="word" onDone={vi.fn()} />)
    const input = screen.getByLabelText('Ta réponse en espagnol')
    await userEvent.type(input, 'la habitaci')
    await userEvent.click(screen.getByRole('button', { name: 'ó' }))
    await userEvent.type(input, 'n')
    expect(input).toHaveValue('la habitación')
  })
})

describe('ExerciseCard — phrase à trous', () => {
  it('affiche la phrase, attend le mot seul, montre la phrase complète', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="cloze" clozeIndex={0} onDone={onDone} />)
    expect(screen.getByText('Tu as le billet d’avion ?')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'billete{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('¿Tienes el billete de avión?')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].outcome).toBe('exact')
  })
})

describe('DiscoverCard', () => {
  it('montre le mot espagnol et un exemple, puis continue', async () => {
    const onDone = vi.fn()
    render(<DiscoverCard item={billete} onDone={onDone} />)
    expect(screen.getByText('el billete')).toBeInTheDocument()
    expect(screen.getByText('¿Tienes el billete de avión?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /continuer/ }))
    expect(onDone).toHaveBeenCalledOnce()
  })
})
