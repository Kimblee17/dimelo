import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { BURST_MS, matchBurstWord, type BurstWord } from '../../challenges/scores'
import { SpeechError, type Listening, type SpeechFailure } from '../../speech'
import { AccentBar } from '../components/AccentBar'
import { MicIcon } from '../components/MicIcon'

interface Props {
  /** Mots acceptés : ceux du thème. */
  words: BurstWord[]
  /** Mot espagnol affiché pour un item trouvé. */
  labelOf: (itemId: string) => string
  listen?: () => Listening
  startWithKeyboard?: boolean
  onVoiceFailure?: (reason: SpeechFailure) => void
  /** Fin des 45 s : items trouvés, dans l'ordre. */
  onEnd: (found: string[]) => void
  /** Horloge en millisecondes (injectable pour les tests). */
  clock?: () => number
}

/** Retour affiché : le mot (`word`), seul en espagnol, entre un texte français avant et après. */
type Feedback = { tone: 'ok' | 'ko'; before?: string; word?: string; after?: string }

const failureOf = (error: unknown): SpeechFailure => (error instanceof SpeechError ? error.reason : 'unavailable')

/** Rafale (spec § 7) : 45 s pour citer un maximum de mots du thème, un par un, tapés ou dictés. */
export function BurstChallenge({ words, labelOf, listen, startWithKeyboard = false, onVoiceFailure, onEnd, clock = Date.now }: Props) {
  const [startedAt] = useState(clock)
  const [now, setNow] = useState(startedAt)
  const [found, setFound] = useState<string[]>([])
  /** Trouvés à jour, lus par le résultat d'une écoute et par la fin du chrono. */
  const foundRef = useRef<string[]>([])
  const [value, setValue] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [mode, setMode] = useState<'voice' | 'keyboard'>(listen && !startWithKeyboard ? 'voice' : 'keyboard')
  const [notice, setNotice] = useState<string | null>(null)
  const [listening, setListening] = useState(false)
  const listeningRef = useRef<Listening | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const ended = useRef(false)
  const remaining = Math.max(0, BURST_MS - (now - startedAt))

  useEffect(() => {
    const timer = setInterval(() => setNow(clock()), 200)
    return () => clearInterval(timer)
  }, [clock])

  // Quitter l'écran arrête l'écoute en cours.
  useEffect(() => () => listeningRef.current?.cancel(), [])

  useEffect(() => {
    if (remaining > 0 || ended.current) return
    ended.current = true
    listeningRef.current?.cancel()
    listeningRef.current = null
    onEnd(foundRef.current)
  }, [remaining, onEnd])

  useLayoutEffect(() => {
    if (caret.current === null) return
    inputRef.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  /** Retient le premier candidat qui correspond à un mot du thème. */
  const take = (candidates: string[], shown: string) => {
    if (ended.current) return
    for (const text of candidates) {
      const itemId = matchBurstWord(text, words)
      if (itemId === undefined) continue
      if (foundRef.current.includes(itemId)) {
        setFeedback({ tone: 'ko', before: 'Déjà dit : ', word: labelOf(itemId) })
        return
      }
      foundRef.current = [...foundRef.current, itemId]
      setFound(foundRef.current)
      setFeedback({ tone: 'ok', before: '+1 : ', word: labelOf(itemId) })
      return
    }
    setFeedback({ tone: 'ko', before: '« ', word: shown, after: ' » : pas trouvé dans ce thème' })
  }

  const fail = (reason: SpeechFailure) => {
    if (reason === 'aborted') return
    if (reason === 'silence') {
      setFeedback({ tone: 'ko', before: 'Je n’ai rien entendu.' })
      return
    }
    setNotice('La voix ne marche pas pour l’instant : continue au clavier.')
    setMode('keyboard')
    onVoiceFailure?.(reason)
  }

  const startListening = () => {
    if (!listen || listeningRef.current || ended.current) return
    let session: Listening
    try {
      session = listen()
    } catch (error) {
      fail(failureOf(error))
      return
    }
    listeningRef.current = session
    setListening(true)
    session.result.then(
      (alternatives) => {
        if (listeningRef.current !== session) return
        listeningRef.current = null
        setListening(false)
        const heard = alternatives.map((text) => text.trim()).filter((text) => text !== '')
        if (heard.length === 0) return fail('silence')
        take(heard, heard[0])
      },
      (error: unknown) => {
        if (listeningRef.current !== session) return
        listeningRef.current = null
        setListening(false)
        fail(failureOf(error))
      },
    )
  }

  const switchMode = (next: 'voice' | 'keyboard') => {
    listeningRef.current?.cancel()
    listeningRef.current = null
    setListening(false)
    setNotice(null)
    setMode(next)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (value.trim() === '') return
    take([value], value.trim())
    setValue('')
    // Le champ garde le focus : sur Android, le clavier reste ouvert entre deux mots.
    inputRef.current?.focus()
  }

  const insert = (character: string) => {
    const input = inputRef.current
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? value.length
    caret.current = start + character.length
    setValue(value.slice(0, start) + character + value.slice(end))
    input?.focus()
  }

  const seconds = Math.ceil(remaining / 1000)

  return (
    <section className="card stack">
      <div className="challenge-bar">
        <span className="challenge-clock" role="timer" aria-label={`${seconds} secondes restantes`}>
          {seconds} s
        </span>
        <strong aria-live="polite">
          {found.length} {found.length > 1 ? 'mots' : 'mot'}
        </strong>
      </div>
      <div className="countdown" aria-hidden="true">
        <div style={{ width: `${(remaining / BURST_MS) * 100}%` }} />
      </div>

      {feedback && (
        <p className={`burst-feedback ${feedback.tone}`} role="status">
          {feedback.before}
          {feedback.word !== undefined && <span lang="es">{feedback.word}</span>}
          {feedback.after}
        </p>
      )}

      {mode === 'voice' && listen ? (
        <div className="stack">
          <button
            type="button"
            className={listening ? 'btn btn-block btn-mic btn-listening' : 'btn btn-primary btn-block btn-mic'}
            aria-pressed={listening}
            autoFocus
            onClick={listening ? () => listeningRef.current?.stop() : startListening}
          >
            <MicIcon />
            {listening ? 'J’écoute…' : 'Dire un mot'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => switchMode('keyboard')}>
            Taper au clavier
          </button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit}>
          {notice && (
            <p className="voice-notice" role="status">
              {notice}
            </p>
          )}
          <input
            ref={inputRef}
            className="answer-input"
            aria-label="Un mot du thème, en espagnol"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            lang="es"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="send"
          />
          <AccentBar onInsert={insert} />
          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={value.trim() === ''}
            onMouseDown={(event) => event.preventDefault()}
          >
            Valider
          </button>
          {listen && (
            <button type="button" className="btn btn-ghost" onClick={() => switchMode('voice')}>
              Dire à voix haute
            </button>
          )}
        </form>
      )}

      {found.length > 0 && (
        <ul className="chips" aria-label="Mots trouvés">
          {found.map((itemId) => (
            <li key={itemId} lang="es">
              {labelOf(itemId)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
