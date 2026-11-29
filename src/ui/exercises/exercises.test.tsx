import { describe, expect, it, vi, type Mock } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Item } from '../../content/types'
import type { RatingValue } from '../../shared/types'
import { ExerciseCard, type ExerciseResult } from './ExerciseCard'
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
  return () => times.shift() ?? 9999
}

type CheckMock = Mock<(result: ExerciseResult) => Promise<RatingValue>>
type CardProps = Parameters<typeof ExerciseCard>[0]

/** `onCheck` qui attribue toujours la même note. */
const rated = (rating: RatingValue): CheckMock => vi.fn(async () => rating)

function renderCard({ onCheck = rated(3), ...props }: Partial<Omit<CardProps, 'onCheck'>> & { onCheck?: CheckMock } = {}) {
  const onNext = vi.fn()
  render(<ExerciseCard item={billete} exercise="word" onCheck={onCheck} onNext={onNext} {...props} />)
  return { onCheck, onNext, input: screen.getByLabelText('Ta réponse en espagnol') }
}

describe('ExerciseCard — mot', () => {
  it('réponse juste : résultat transmis, message selon la note, puis étape suivante', async () => {
    const { onCheck, onNext, input } = renderCard({ clock: fakeClock() })
    expect(screen.getByText('le billet')).toBeInTheDocument()
    await userEvent.type(input, 'el billete{Enter}')
    expect(onCheck).toHaveBeenCalledWith({ outcome: 'exact', ms: 3000, hint: 0 })
    expect(await screen.findByText('¡Correcto!')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onNext).toHaveBeenCalledOnce()
  })

  it('note Easy : ¡Perfecto!', async () => {
    const { input } = renderCard({ onCheck: rated(4) })
    await userEvent.type(input, 'el billete{Enter}')
    expect(await screen.findByText('¡Perfecto!')).toBeInTheDocument()
  })

  it('juste mais noté Hard : le message dit pourquoi', async () => {
    const { input } = renderCard({ onCheck: rated(2) })
    await userEvent.type(input, 'el billete{Enter}')
    expect(await screen.findByRole('status')).toHaveTextContent('Juste, mais à revoir')
    expect(screen.getByRole('status')).toHaveTextContent('Un peu lent : il reviendra bientôt.')
  })

  it('faute de frappe notée Hard : remarque d’orthographe', async () => {
    const { onCheck, input } = renderCard({ onCheck: rated(2) })
    await userEvent.type(input, 'el bilete{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('typo')
    expect(await screen.findByRole('status')).toHaveTextContent('Attention à l’orthographe.')
  })

  it('accent oublié : juste, avec la remarque et la bonne orthographe', async () => {
    const { onCheck, input } = renderCard({ item: habitacion })
    await userEvent.type(input, 'la habitacion{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('accent')
    expect(await screen.findByRole('status')).toHaveTextContent('¡Correcto!')
    expect(screen.getByRole('status')).toHaveTextContent('Attention aux accents.')
    expect(screen.getByRole('status')).toHaveTextContent('la habitación')
  })

  it('indice : article puis premières lettres, niveau transmis', async () => {
    const { onCheck, input } = renderCard({ onCheck: rated(2) })
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    expect(screen.getByText('Indice : el b…')).toBeInTheDocument()
    await userEvent.type(input, 'el billete{Enter}')
    expect(onCheck.mock.calls[0][0].hint).toBe(1)
    expect(await screen.findByRole('status')).toHaveTextContent('Trouvé avec un indice')
  })

  it('« Je ne sais pas » : affiche la réponse et transmet skipped', async () => {
    const { onCheck } = renderCard({ onCheck: rated(1) })
    await userEvent.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    expect(onCheck.mock.calls[0][0].outcome).toBe('skipped')
    expect(await screen.findByRole('status')).toHaveTextContent('Pas tout à fait')
    expect(screen.getByRole('status')).toHaveTextContent('el billete')
  })

  it('« Continuer » attend la note ; si l’enregistrement échoue, on peut quand même avancer', async () => {
    const { onNext, input } = renderCard({ onCheck: vi.fn(() => Promise.reject(new Error('disque plein'))) as CheckMock })
    await userEvent.type(input, 'el billete{Enter}')
    expect(await screen.findByText('Réponse non enregistrée : elle ne comptera pas.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onNext).toHaveBeenCalledOnce()
  })

  it('indice mis en avant après le délai, jusqu’à ce qu’il soit utilisé', async () => {
    renderCard({ nudgeHintAfterMs: 0 })
    await userEvent.click(await screen.findByRole('button', { name: 'Besoin d’un indice ?' }))
    expect(screen.getByRole('button', { name: 'Indice' })).not.toHaveClass('btn-nudge')
  })

  it('les touches d’accent s’insèrent dans la réponse', async () => {
    const { input } = renderCard({ item: habitacion })
    await userEvent.type(input, 'la habitaci')
    await userEvent.click(screen.getByRole('button', { name: 'ó' }))
    await userEvent.type(input, 'n')
    expect(input).toHaveValue('la habitación')
  })
})

describe('ExerciseCard — phrase à trous', () => {
  it('affiche la phrase, attend le mot seul, montre la phrase complète', async () => {
    const { onCheck, input } = renderCard({ exercise: 'cloze', clozeIndex: 0 })
    expect(screen.getByText('Tu as le billet d’avion ?')).toBeInTheDocument()
    await userEvent.type(input, 'billete{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('exact')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('¿Tienes el billete de avión?'))
  })

  it('l’indice vient du mot manquant, sans article', async () => {
    renderCard({ exercise: 'cloze', clozeIndex: 0 })
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    expect(screen.getByText('Indice : b…')).toBeInTheDocument()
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
