import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { checkAnswer, type CheckTarget } from '../../checker/check'
import { hintFor } from '../../checker/hint'
import { checkSpoken } from '../../checker/spoken'
import { fillBlank } from '../../content/fill'
import type { Item } from '../../content/types'
import type { HintLevel, InputMode, Outcome, RatingValue } from '../../shared/types'
import { SpeechError, type Listening, type SpeechFailure } from '../../speech'
import { AccentBar } from '../components/AccentBar'

export type CardExercise = 'word' | 'cloze'

export interface ExerciseResult {
  outcome: Outcome
  ms: number
  hint: HintLevel
  input: InputMode
}

interface Props {
  item: Item
  exercise: CardExercise
  /** Enregistre la réponse et renvoie la note attribuée, qui décide du message affiché. */
  onCheck: (result: ExerciseResult) => Promise<RatingValue>
  /** Passe à l'étape suivante. */
  onNext: () => void
  /** Délai après lequel le bouton d'indice est mis en avant (rampe, session allégée). */
  nudgeHintAfterMs?: number
  /** Démarre une écoute ; absent si la réponse à voix haute est désactivée ou impossible. */
  listen?: () => Listening
  /** Démarre au clavier même si `listen` est fourni (la voix a échoué durablement dans la session). */
  startWithKeyboard?: boolean
  /** Signale chaque repli sur le clavier (hors abandon). */
  onVoiceFailure?: (reason: SpeechFailure) => void
  /** Prononce un texte espagnol ; absent si l'audio est désactivé ou sans voix es-ES. */
  say?: (text: string) => void
  /** Phrase à trous à utiliser ; tirée au hasard si absent. */
  clozeIndex?: number
  /** Horloge en millisecondes (injectable pour les tests). */
  clock?: () => number
}

const TITLES: Record<RatingValue, string> = {
  4: '¡Perfecto!',
  3: '¡Correcto!',
  2: 'Juste, mais à revoir',
  1: 'Pas tout à fait…',
}

/** Pourquoi on repasse au clavier (spec § 12). La préférence vocale reste activée. */
const FALLBACK: Record<Exclude<SpeechFailure, 'aborted'>, string> = {
  denied: 'Micro non autorisé : réponds au clavier. Tu peux l’autoriser dans les réglages du navigateur.',
  'no-mic': 'Aucun micro détecté : réponds au clavier.',
  network: 'La reconnaissance vocale a besoin d’internet : réponds au clavier.',
  silence: 'Je n’ai rien entendu : réponds au clavier, ou réessaie.',
  unavailable: 'Reconnaissance vocale indisponible : réponds au clavier.',
}

/** Pourquoi une réponse juste est notée Hard (spec § 5.1). */
function hardReason(result: ExerciseResult): string {
  if (result.outcome === 'typo') return result.input === 'voice' ? 'Attention à la prononciation.' : 'Attention à l’orthographe.'
  if (result.outcome === 'article') return 'Attention à l’article.'
  if (result.hint > 0) return 'Trouvé avec un indice : il reviendra bientôt.'
  return 'Un peu lent : il reviendra bientôt.'
}

function remark(result: ExerciseResult, rating: RatingValue): string | undefined {
  if (rating === 2) return hardReason(result)
  if (result.outcome === 'accent') return 'Attention aux accents.'
  if (result.outcome === 'skipped') return 'Voici la réponse. Elle reviendra un peu plus loin.'
  return undefined
}

const TONE: Record<RatingValue, string> = { 4: 'ok', 3: 'ok', 2: 'warn', 1: 'ko' }

const failureOf = (error: unknown): SpeechFailure => (error instanceof SpeechError ? error.reason : 'unavailable')

function MicIcon() {
  return (
    <svg className="mic-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.93V21h2v-3.07A7 7 0 0 0 19 11h-2Z"
      />
    </svg>
  )
}

export function ExerciseCard({
  item,
  exercise,
  onCheck,
  onNext,
  nudgeHintAfterMs,
  listen,
  startWithKeyboard = false,
  onVoiceFailure,
  say,
  clozeIndex,
  clock = () => performance.now(),
}: Props) {
  const [index] = useState(() => clozeIndex ?? Math.floor(Math.random() * (item.cloze?.length ?? 1)))
  const cloze = exercise === 'cloze' ? item.cloze?.[index] : undefined
  const clozeAnswers = cloze ? [cloze.answer, ...(cloze.accept ?? [])] : []
  // Pour une phrase à trous, la phrase entière est acceptée aussi (utile à l'oral).
  const target: CheckTarget = cloze
    ? { answers: [...clozeAnswers, ...clozeAnswers.map((answer) => fillBlank(cloze.es, answer))] }
    : { answers: [item.es, ...item.accept], gender: item.gender }
  const fullAnswer = cloze ? fillBlank(cloze.es, cloze.answer) : item.es

  const [startedAt] = useState(() => clock())
  /** Temps perdu en écoutes ratées, retiré du temps de réponse. */
  const lostMs = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [value, setValue] = useState('')
  const [hint, setHint] = useState<HintLevel>(0)
  const [result, setResult] = useState<ExerciseResult | null>(null)
  const [rating, setRating] = useState<RatingValue | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [nudge, setNudge] = useState(false)
  const [mode, setMode] = useState<InputMode>(listen && !startWithKeyboard ? 'voice' : 'keyboard')
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const listeningRef = useRef<Listening | null>(null)

  useLayoutEffect(() => {
    if (caret.current === null) return
    inputRef.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  // « Continuer » ne prend le focus qu'une fois la note connue (Entrée enchaîne alors).
  const continueRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (rating !== null || saveFailed) continueRef.current?.focus()
  }, [rating, saveFailed])

  useEffect(() => {
    if (nudgeHintAfterMs === undefined) return
    const timer = setTimeout(() => setNudge(true), nudgeHintAfterMs)
    return () => clearTimeout(timer)
  }, [nudgeHintAfterMs])

  // Quitter la carte arrête l'écoute en cours.
  useEffect(() => () => listeningRef.current?.cancel(), [])

  const finish = (outcome: Outcome, input: InputMode) => {
    if (result) return
    const ms = Math.max(0, Math.round(clock() - startedAt - lostMs.current))
    const answered: ExerciseResult = { outcome, ms, hint, input }
    setResult(answered)
    say?.(fullAnswer)
    onCheck(answered).then(setRating, () => setSaveFailed(true))
  }
  // Le résultat de l'écoute arrive plus tard : il doit voir l'état à jour (indice utilisé, réponse déjà donnée).
  const finishRef = useRef(finish)
  finishRef.current = finish

  const stopListening = () => {
    listeningRef.current?.cancel()
    listeningRef.current = null
    setListening(false)
  }

  const fallBack = (reason: SpeechFailure) => {
    if (reason === 'aborted') return
    setNotice(FALLBACK[reason])
    setMode('keyboard')
    onVoiceFailure?.(reason)
  }

  const startListening = () => {
    if (!listen || listeningRef.current) return
    const listenedAt = clock()
    /** Une écoute ratée (hors abandon, qui n'est pas un échec subi) ne compte pas dans le temps de réponse. */
    const failed = (reason: SpeechFailure) => {
      if (reason !== 'aborted') lostMs.current += clock() - listenedAt
      fallBack(reason)
    }
    let session: Listening
    try {
      session = listen()
    } catch (error) {
      failed(failureOf(error))
      return
    }
    listeningRef.current = session
    setListening(true)
    session.result.then(
      (alternatives) => {
        if (listeningRef.current !== session) return
        listeningRef.current = null
        setListening(false)
        const spoken = checkSpoken(alternatives, target)
        if (spoken.heard === '') return failed('silence')
        setHeard(spoken.heard)
        finishRef.current(spoken.outcome, 'voice')
      },
      (error: unknown) => {
        if (listeningRef.current !== session) return
        listeningRef.current = null
        setListening(false)
        failed(failureOf(error))
      },
    )
  }

  const switchMode = (next: InputMode) => {
    stopListening()
    setNotice(null)
    setMode(next)
  }

  const skip = () => {
    stopListening()
    finish('skipped', mode)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (value.trim() === '') return
    finish(checkAnswer(value, target).outcome, 'keyboard')
  }

  const insert = (character: string) => {
    const input = inputRef.current
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? value.length
    caret.current = start + character.length
    setValue(value.slice(0, start) + character + value.slice(end))
    input?.focus()
  }

  const [before, after] = cloze ? cloze.es.split('___') : ['', '']
  const showNudge = nudge && hint === 0

  const hintLine = hint > 0 && <p className="hint">Indice : {hintFor(target.answers[0], hint)}</p>
  const helpRow = (
    <div className="row">
      <button
        type="button"
        className={showNudge ? 'btn btn-nudge' : 'btn'}
        disabled={hint >= 2}
        // Garde le focus dans le champ : le clavier du téléphone reste ouvert.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setHint((hint + 1) as HintLevel)}
      >
        {showNudge ? 'Besoin d’un indice ?' : 'Indice'}
      </button>
      <button type="button" className="btn" onClick={skip}>
        Je ne sais pas
      </button>
    </div>
  )

  return (
    <section className="card stack">
      {cloze ? (
        <div>
          <span className="eyebrow">Complète la phrase</span>
          <p className="prompt prompt-es" lang="es">
            {before}
            <span className="blank" aria-label="mot manquant" />
            {after}
          </p>
          <p className="muted">{cloze.fr}</p>
        </div>
      ) : (
        <div>
          <span className="eyebrow">Dis-le en espagnol</span>
          <p className="prompt">{item.fr}</p>
          {item.gender && <p className="muted">avec l’article (el / la)</p>}
        </div>
      )}

      {result === null && mode === 'voice' && listen && (
        <div className="stack">
          <button
            type="button"
            className={listening ? 'btn btn-block btn-mic btn-listening' : 'btn btn-primary btn-block btn-mic'}
            aria-pressed={listening}
            autoFocus
            onClick={listening ? () => listeningRef.current?.stop() : startListening}
          >
            <MicIcon />
            {listening ? 'J’écoute… touche quand tu as fini' : 'Parler'}
          </button>
          {hintLine}
          {helpRow}
          <button type="button" className="btn btn-ghost" onClick={() => switchMode('keyboard')}>
            Répondre au clavier
          </button>
        </div>
      )}

      {result === null && mode === 'keyboard' && (
        <form className="stack" onSubmit={submit}>
          {notice && (
            <p className="voice-notice" role="status">
              {notice}
            </p>
          )}
          <input
            ref={inputRef}
            className="answer-input"
            aria-label="Ta réponse en espagnol"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            lang="es"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
          />
          <AccentBar onInsert={insert} />
          {hintLine}
          <button type="submit" className="btn btn-primary btn-block" disabled={value.trim() === ''}>
            Valider
          </button>
          {helpRow}
          {listen && (
            <button type="button" className="btn btn-ghost" onClick={() => switchMode('voice')}>
              Répondre à voix haute
            </button>
          )}
        </form>
      )}

      {result !== null && (
        <div className="stack">
          <div className={`feedback ${rating ? TONE[rating] : 'pending'}`} role="status" aria-live="polite">
            {rating && <strong>{TITLES[rating]}</strong>}
            {rating && remark(result, rating) && <p>{remark(result, rating)}</p>}
            {saveFailed && <p>Réponse non enregistrée : elle ne comptera pas.</p>}
            {heard !== null && (
              <p>
                Entendu : « <span lang="es">{heard}</span> »
              </p>
            )}
            <p>
              Réponse : <strong lang="es">{fullAnswer}</strong>
            </p>
          </div>
          <div className="row">
            {say && (
              <button type="button" className="btn" onClick={() => say(fullAnswer)}>
                Écouter
              </button>
            )}
            <button
              ref={continueRef}
              type="button"
              className="btn btn-primary"
              disabled={rating === null && !saveFailed}
              onClick={onNext}
            >
              Continuer
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
