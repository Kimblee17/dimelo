import { describe, expect, it, vi, type Mock } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadContent } from '../../content'
import type { Item } from '../../content/types'
import type { RatingValue } from '../../shared/types'
import { SpeechError, type Listening, type SpeechFailure } from '../../speech'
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
    expect(onCheck).toHaveBeenCalledWith({ outcome: 'exact', ms: 3000, hint: 0, input: 'keyboard' })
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

  it('hors entraînement (scène) : les remarques ne promettent pas de retour', async () => {
    const slow = renderCard({ onCheck: rated(2), practice: false })
    await userEvent.type(slow.input, 'el billete{Enter}')
    expect(await screen.findByRole('status')).toHaveTextContent('Un peu lent.')
    expect(screen.getByRole('status')).not.toHaveTextContent('reviendra')
    cleanup()
    renderCard({ onCheck: rated(2), practice: false })
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'el billete{Enter}')
    expect(await screen.findByRole('status')).toHaveTextContent('Trouvé avec un indice.')
    expect(screen.getByRole('status')).not.toHaveTextContent('reviendra')
    cleanup()
    renderCard({ onCheck: rated(1), practice: false })
    await userEvent.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Voici la réponse.')
    expect(screen.getByRole('status')).not.toHaveTextContent('reviendra')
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
    const { onCheck, input } = renderCard({ exercise: 'cloze', variant: 0 })
    expect(screen.getByText('Tu as le billet d’avion ?')).toBeInTheDocument()
    await userEvent.type(input, 'billete{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('exact')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('¿Tienes el billete de avión?'))
  })

  it('l’indice vient du mot manquant, sans article', async () => {
    renderCard({ exercise: 'cloze', variant: 0 })
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    expect(screen.getByText('Indice : b…')).toBeInTheDocument()
  })
})

describe('ExerciseCard — phrase à trous entière', () => {
  it('la phrase entière est acceptée aussi', async () => {
    const { onCheck, input } = renderCard({ exercise: 'cloze', variant: 0 })
    await userEvent.type(input, 'Tienes el billete de avion{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('accent')
  })
})

/** Écoute factice : le test décide de ce qui est entendu, ou de l'échec. */
function fakeListening() {
  let resolve!: (alternatives: string[]) => void
  let reject!: (error: SpeechError) => void
  const result = new Promise<string[]>((res, rej) => {
    resolve = res
    reject = rej
  })
  const listening: Listening = {
    result,
    stop: vi.fn(),
    cancel: vi.fn(() => reject(new SpeechError('aborted'))),
  }
  return {
    listen: vi.fn(() => listening),
    listening,
    hear: (...alternatives: string[]) => resolve(alternatives),
    fail: (reason: SpeechFailure) => reject(new SpeechError(reason)),
  }
}

function renderVoiceCard(props: Partial<Omit<CardProps, 'onCheck'>> & { onCheck?: CheckMock } = {}) {
  const voice = fakeListening()
  const onCheck = props.onCheck ?? rated(3)
  render(<ExerciseCard item={billete} exercise="word" onNext={vi.fn()} listen={voice.listen} {...props} onCheck={onCheck} />)
  return { voice, onCheck }
}

describe('ExerciseCard — voix', () => {
  it('réponse dictée juste : transmise comme « voice », transcription affichée, réponse prononcée', async () => {
    const say = vi.fn()
    const { voice, onCheck } = renderVoiceCard({ say })
    expect(screen.queryByLabelText('Ta réponse en espagnol')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    expect(screen.getByRole('button', { name: /J’écoute/ })).toBeInTheDocument()
    voice.hear('el valle te', 'El billete')
    expect(await screen.findByText('¡Correcto!')).toBeInTheDocument()
    expect(onCheck.mock.calls[0][0]).toMatchObject({ outcome: 'exact', input: 'voice' })
    expect(screen.getByRole('status')).toHaveTextContent('Entendu : « El billete »')
    expect(say).toHaveBeenCalledWith('el billete')
  })

  it('toucher le bouton pendant l’écoute demande le résultat', async () => {
    const { voice } = renderVoiceCard()
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    await userEvent.click(screen.getByRole('button', { name: /J’écoute/ }))
    expect(voice.listening.stop).toHaveBeenCalledOnce()
  })

  it.each([
    ['denied', 'Micro non autorisé'],
    ['network', 'a besoin d’internet'],
    ['silence', 'Je n’ai rien entendu'],
  ] as const)('échec %s : bascule sur le clavier avec un message', async (reason, message) => {
    const { voice, onCheck } = renderVoiceCard()
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    voice.fail(reason)
    expect(await screen.findByText(new RegExp(message))).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'el billete{Enter}')
    expect(onCheck.mock.calls[0][0]).toMatchObject({ outcome: 'exact', input: 'keyboard' })
  })

  it('on peut choisir le clavier, puis revenir à la voix', async () => {
    const { voice } = renderVoiceCard()
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    await userEvent.click(screen.getByRole('button', { name: 'Répondre au clavier' }))
    expect(voice.listening.cancel).toHaveBeenCalledOnce()
    expect(screen.getByLabelText('Ta réponse en espagnol')).toBeInTheDocument()
    expect(screen.queryByText(/réponds au clavier/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Répondre à voix haute' }))
    expect(screen.getByRole('button', { name: 'Parler' })).toBeInTheDocument()
  })

  it('« Je ne sais pas » pendant l’écoute l’arrête ; un résultat tardif est ignoré', async () => {
    const { voice, onCheck } = renderVoiceCard({ onCheck: rated(1) })
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    await userEvent.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    voice.hear('el billete')
    expect(await screen.findByText('Pas tout à fait…')).toBeInTheDocument()
    expect(onCheck).toHaveBeenCalledOnce()
    expect(onCheck.mock.calls[0][0]).toMatchObject({ outcome: 'skipped', input: 'voice' })
  })

  it('l’indice demandé pendant l’écoute compte pour la réponse dictée', async () => {
    const { voice, onCheck } = renderVoiceCard({ onCheck: rated(2) })
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    voice.hear('el billete')
    expect(await screen.findByText('Juste, mais à revoir')).toBeInTheDocument()
    expect(onCheck.mock.calls[0][0]).toMatchObject({ hint: 1, input: 'voice' })
  })

  it('phrase à trous dictée en entier : acceptée', async () => {
    const { voice, onCheck } = renderVoiceCard({ exercise: 'cloze', variant: 0 })
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    voice.hear('¿Tienes el billete de avión?')
    expect(await screen.findByText('¡Correcto!')).toBeInTheDocument()
    expect(onCheck.mock.calls[0][0].outcome).toBe('exact')
  })

  it('échec : le message de repli est annoncé ; le bouton du micro expose son état', async () => {
    const { voice } = renderVoiceCard()
    const mic = screen.getByRole('button', { name: 'Parler' })
    expect(mic).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(mic)
    expect(screen.getByRole('button', { name: /J’écoute/ })).toHaveAttribute('aria-pressed', 'true')
    voice.fail('denied')
    expect(await screen.findByRole('status')).toHaveTextContent('Micro non autorisé')
  })

  it('seuls les textes espagnols sont marqués en espagnol', async () => {
    const { voice } = renderVoiceCard()
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    voice.hear('El billete')
    const heard = await screen.findByText('El billete')
    expect(heard).toHaveAttribute('lang', 'es')
    expect(heard.parentElement).not.toHaveAttribute('lang')
    const answer = screen.getByText('el billete', { selector: 'strong' })
    expect(answer).toHaveAttribute('lang', 'es')
    expect(answer.parentElement).not.toHaveAttribute('lang')
  })

  it('startWithKeyboard : la carte démarre au clavier, la voix reste proposée', async () => {
    const { voice } = renderVoiceCard({ startWithKeyboard: true })
    expect(screen.getByLabelText('Ta réponse en espagnol')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Parler' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Répondre à voix haute' }))
    expect(screen.getByRole('button', { name: 'Parler' })).toBeInTheDocument()
    expect(voice.listen).not.toHaveBeenCalled()
  })

  it('onVoiceFailure reçoit la raison du repli, pas un abandon', async () => {
    const onVoiceFailure = vi.fn()
    const denied = renderVoiceCard({ onVoiceFailure })
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    denied.voice.fail('denied')
    await screen.findByText(/Micro non autorisé/)
    expect(onVoiceFailure).toHaveBeenCalledExactlyOnceWith('denied')

    cleanup()
    onVoiceFailure.mockClear()
    renderVoiceCard({ onVoiceFailure })
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    await userEvent.click(screen.getByRole('button', { name: 'Répondre au clavier' }))
    await Promise.resolve()
    expect(onVoiceFailure).not.toHaveBeenCalled()
  })

  it('une écoute ratée n’est pas comptée dans le temps de réponse', async () => {
    // Montage 1 000, début d'écoute 2 000, échec 10 000, validation au clavier 13 000.
    const times = [1000, 2000, 10000, 13000]
    const { voice, onCheck } = renderVoiceCard({ clock: () => times.shift() ?? 99999 })
    await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
    voice.fail('silence')
    await userEvent.type(await screen.findByLabelText('Ta réponse en espagnol'), 'el billete{Enter}')
    expect(onCheck.mock.calls[0][0]).toMatchObject({ outcome: 'exact', ms: 4000, input: 'keyboard' })
  })

  it('« Écouter » relit la réponse ; sans audio, pas de bouton', async () => {
    const say = vi.fn()
    const { input } = renderCard({ say })
    await userEvent.type(input, 'el billete{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Écouter' }))
    expect(say).toHaveBeenCalledTimes(2)
    cleanup()
    const plain = renderCard()
    await userEvent.type(plain.input, 'el billete{Enter}')
    await screen.findByText('¡Correcto!')
    expect(screen.queryByRole('button', { name: 'Écouter' })).not.toBeInTheDocument()
  })
})

describe('DiscoverCard', () => {
  it('montre le mot espagnol et un exemple, puis continue', async () => {
    const onDone = vi.fn()
    render(<DiscoverCard item={billete} onDone={onDone} />)
    expect(screen.getByText('el billete')).toBeInTheDocument()
    expect(screen.getByText('¿Tienes el billete de avión?')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Écouter' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /continuer/ }))
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('fait entendre le mot à l’affichage, et sur demande', async () => {
    const say = vi.fn()
    render(<DiscoverCard item={billete} onDone={vi.fn()} say={say} />)
    expect(say).toHaveBeenCalledWith('el billete')
    await userEvent.click(screen.getByRole('button', { name: 'Écouter' }))
    expect(say).toHaveBeenCalledTimes(2)
  })
})

describe('ExerciseCard — conjugaison, phrase, situation (M4)', () => {
  const content = loadContent()
  const tener = content.verbsById.get('tener')!

  it('conjugaison : consigne avec la personne et le temps ; une autre personne est fausse', async () => {
    const onCheck = rated(1)
    render(
      <ExerciseCard item={content.itemsById.get('verb:tener:presente')!} exercise="conjugation" verb={tener} person={1} onCheck={onCheck} onNext={vi.fn()} />,
    )
    expect(screen.getByText('Conjugue')).toBeInTheDocument()
    expect(screen.getByText('tú')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'tiene{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('wrong')
    expect(await screen.findByRole('status')).toHaveTextContent('Réponse : tienes')
  })

  it('phrase proche du modèle : l’utilisateur se juge, avec le temps de sa réponse', async () => {
    const onCheck = rated(3)
    render(
      <ExerciseCard item={content.itemsById.get('madrid:la-reserva')!} exercise="sentence" variant={0} onCheck={onCheck} onNext={vi.fn()} clock={fakeClock()} />,
    )
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Yo tengo la reserva{Enter}')
    const judge = screen.getByRole('group', { name: 'Juge ta réponse' })
    expect(judge).toHaveTextContent('Modèle : Tengo una reserva.')
    expect(onCheck).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'J’avais juste' }))
    expect(onCheck).toHaveBeenCalledWith({ outcome: 'self-good', ms: 3000, hint: 0, input: 'keyboard' })
    expect(await screen.findByText('¡Correcto!')).toBeInTheDocument()
  })

  it('jugement : le focus va sur le bloc du modèle, Entrée ne valide pas « J’avais juste »', async () => {
    const onCheck = rated(3)
    render(<ExerciseCard item={content.itemsById.get('madrid:la-reserva')!} exercise="sentence" variant={0} onCheck={onCheck} onNext={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Yo tengo la reserva{Enter}')
    const block = screen.getByRole('status')
    expect(block).toHaveTextContent('Ta réponse diffère du modèle')
    expect(block).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onCheck).not.toHaveBeenCalled()
  })

  it('« À peu près » et « Raté » donnent self-hard et wrong', async () => {
    const onCheck = rated(2)
    render(<ExerciseCard item={content.itemsById.get('madrid:la-reserva')!} exercise="sentence" variant={0} onCheck={onCheck} onNext={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Yo tengo la reserva{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'À peu près' }))
    expect(onCheck.mock.calls[0][0].outcome).toBe('self-hard')
    expect(await screen.findByRole('status')).toHaveTextContent('À peu près : elle reviendra bientôt.')
    cleanup()
    const failed = rated(1)
    render(<ExerciseCard item={content.itemsById.get('madrid:la-reserva')!} exercise="sentence" variant={0} onCheck={failed} onNext={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Yo tengo la reserva{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Raté' }))
    expect(failed.mock.calls[0][0].outcome).toBe('wrong')
  })

  it('situation : réplique lue à l’affichage ; mot-clé manquant signalé', async () => {
    const say = vi.fn()
    render(
      <ExerciseCard item={content.itemsById.get('madrid:la-habitacion')!} exercise="situation" variant={0} say={say} onCheck={rated(1)} onNext={vi.fn()} />,
    )
    expect(screen.getByText('« Buenas tardes, ¿qué desea? »')).toBeInTheDocument()
    expect(say).toHaveBeenCalledWith('Buenas tardes, ¿qué desea?')
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Quiero una habitación{Enter}')
    expect(await screen.findByRole('status')).toHaveTextContent('Il manquait : « dos noches ».')
  })

  it('situation : « Réécouter » relit la réplique', async () => {
    const say = vi.fn()
    render(
      <ExerciseCard item={content.itemsById.get('madrid:la-habitacion')!} exercise="situation" variant={0} say={say} onCheck={rated(1)} onNext={vi.fn()} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Réécouter' }))
    expect(say).toHaveBeenNthCalledWith(2, 'Buenas tardes, ¿qué desea?')
  })

  describe('réponse dictée coupée (phrase, situation)', () => {
    const habitacionItem = content.itemsById.get('madrid:la-habitacion')!

    async function heardTooShort() {
      const voice = fakeListening()
      const onCheck = rated(1)
      render(<ExerciseCard item={habitacionItem} exercise="situation" variant={0} listen={voice.listen} onCheck={onCheck} onNext={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
      voice.hear('Quiero una habitación')
      await screen.findByRole('button', { name: 'Réessayer' })
      return { voice, onCheck }
    }

    it('fausse : pas de note, la transcription et deux choix', async () => {
      const { onCheck } = await heardTooShort()
      expect(onCheck).not.toHaveBeenCalled()
      expect(screen.getByText(/Entendu :/)).toHaveTextContent('Entendu : « Quiero una habitación »')
      expect(screen.getByRole('button', { name: 'Corriger au clavier' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Je ne sais pas' })).toBeInTheDocument()
    })

    it('« Corriger au clavier » ouvre le champ prérempli', async () => {
      const { onCheck } = await heardTooShort()
      await userEvent.click(screen.getByRole('button', { name: 'Corriger au clavier' }))
      const input = screen.getByLabelText('Ta réponse en espagnol')
      expect(input).toHaveValue('Quiero una habitación')
      await userEvent.type(input, ' para dos noches{Enter}')
      expect(await screen.findByRole('group', { name: 'Juge ta réponse' })).toBeInTheDocument()
      expect(onCheck).not.toHaveBeenCalled()
    })

    it('« Réessayer » relance l’écoute', async () => {
      const { voice } = await heardTooShort()
      await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
      expect(voice.listen).toHaveBeenCalledTimes(2)
    })

    it('un mot dicté faux reste noté', async () => {
      const { voice, onCheck } = renderVoiceCard({ onCheck: rated(1) })
      await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
      voice.hear('la maleta')
      expect(await screen.findByText('Pas tout à fait…')).toBeInTheDocument()
      expect(onCheck.mock.calls[0][0]).toMatchObject({ outcome: 'wrong', input: 'voice' })
    })
  })

  it('fiche de découverte d’un verbe : tableau de conjugaison, les 6 formes lues', () => {
    const say = vi.fn()
    render(<DiscoverCard item={content.itemsById.get('verb:tener:presente')!} verb={tener} say={say} onDone={vi.fn()} />)
    expect(screen.getByText('Nouveau verbe')).toBeInTheDocument()
    expect(screen.getByRole('table')).toHaveTextContent('nosotrostenemos')
    expect(say).toHaveBeenCalledWith('tengo, tienes, tiene, tenemos, tenéis, tienen')
  })
})
