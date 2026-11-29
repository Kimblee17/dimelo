import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { checkAnswer, type CheckTarget } from '../../checker/check'
import { hintFor } from '../../checker/hint'
import { fillBlank } from '../../content/fill'
import type { Item } from '../../content/types'
import type { HintLevel, Outcome, RatingValue } from '../../shared/types'
import { AccentBar } from '../components/AccentBar'

export type CardExercise = 'word' | 'cloze'

export interface ExerciseResult {
  outcome: Outcome
  ms: number
  hint: HintLevel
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

/** Pourquoi une réponse juste est notée Hard (spec § 5.1). */
function hardReason(result: ExerciseResult): string {
  if (result.outcome === 'typo') return 'Attention à l’orthographe.'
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

export function ExerciseCard({ item, exercise, onCheck, onNext, nudgeHintAfterMs, clozeIndex, clock = () => performance.now() }: Props) {
  const [index] = useState(() => clozeIndex ?? Math.floor(Math.random() * (item.cloze?.length ?? 1)))
  const cloze = exercise === 'cloze' ? item.cloze?.[index] : undefined
  const target: CheckTarget = cloze
    ? { answers: [cloze.answer, ...(cloze.accept ?? [])] }
    : { answers: [item.es, ...item.accept], gender: item.gender }
  const fullAnswer = cloze ? fillBlank(cloze.es, cloze.answer) : item.es

  const [startedAt] = useState(() => clock())
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [value, setValue] = useState('')
  const [hint, setHint] = useState<HintLevel>(0)
  const [result, setResult] = useState<ExerciseResult | null>(null)
  const [rating, setRating] = useState<RatingValue | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [nudge, setNudge] = useState(false)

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

  const finish = (outcome: Outcome) => {
    if (result) return
    const answered: ExerciseResult = { outcome, ms: Math.round(clock() - startedAt), hint }
    setResult(answered)
    onCheck(answered).then(setRating, () => setSaveFailed(true))
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (value.trim() === '') return
    finish(checkAnswer(value, target).outcome)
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

      {result === null ? (
        <form className="stack" onSubmit={submit}>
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
          {hint > 0 && <p className="hint">Indice : {hintFor(target.answers[0], hint)}</p>}
          <button type="submit" className="btn btn-primary btn-block" disabled={value.trim() === ''}>
            Valider
          </button>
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
            <button type="button" className="btn" onClick={() => finish('skipped')}>
              Je ne sais pas
            </button>
          </div>
        </form>
      ) : (
        <div className="stack">
          <div className={`feedback ${rating ? TONE[rating] : 'pending'}`} role="status" aria-live="polite">
            {rating && <strong>{TITLES[rating]}</strong>}
            {rating && remark(result, rating) && <p>{remark(result, rating)}</p>}
            {saveFailed && <p>Réponse non enregistrée : elle ne comptera pas.</p>}
            <p lang="es">
              Réponse : <strong>{fullAnswer}</strong>
            </p>
          </div>
          <button
            ref={continueRef}
            type="button"
            className="btn btn-primary btn-block"
            disabled={rating === null && !saveFailed}
            onClick={onNext}
          >
            Continuer
          </button>
        </div>
      )}
    </section>
  )
}
