import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { checkAnswer, type CheckTarget } from '../../checker/check'
import { hintFor } from '../../checker/hint'
import type { Item } from '../../content/types'
import type { HintLevel, Outcome } from '../../shared/types'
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
  onDone: (result: ExerciseResult) => void
  /** Phrase à trous à utiliser ; tirée au hasard si absent. */
  clozeIndex?: number
  /** Horloge en millisecondes (injectable pour les tests). */
  clock?: () => number
}

const REMARKS: Partial<Record<Outcome, string>> = {
  accent: 'Attention aux accents.',
  typo: 'Presque ! Attention à l’orthographe.',
  article: 'Attention à l’article.',
}

const isCorrect = (outcome: Outcome) => outcome !== 'wrong' && outcome !== 'skipped'

export function ExerciseCard({ item, exercise, onDone, clozeIndex, clock = () => performance.now() }: Props) {
  const [index] = useState(() => clozeIndex ?? Math.floor(Math.random() * (item.cloze?.length ?? 1)))
  const cloze = exercise === 'cloze' ? item.cloze?.[index] : undefined
  const target: CheckTarget = cloze
    ? { answers: [cloze.answer, ...(cloze.accept ?? [])] }
    : { answers: [item.es, ...item.accept], gender: item.gender }
  const fullAnswer = cloze ? cloze.es.replace('___', cloze.answer) : item.es

  const startedAt = useRef(clock())
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [value, setValue] = useState('')
  const [hint, setHint] = useState<HintLevel>(0)
  const [result, setResult] = useState<ExerciseResult | null>(null)

  useLayoutEffect(() => {
    if (caret.current === null) return
    inputRef.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  const finish = (outcome: Outcome) => setResult({ outcome, ms: Math.round(clock() - startedAt.current), hint })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (result || value.trim() === '') return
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

  return (
    <section className="card stack" aria-live="polite">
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
            <button type="button" className="btn" disabled={hint >= 2} onClick={() => setHint((hint + 1) as HintLevel)}>
              Indice
            </button>
            <button type="button" className="btn" onClick={() => finish('skipped')}>
              Je ne sais pas
            </button>
          </div>
        </form>
      ) : (
        <div className="stack">
          <div className={`feedback ${isCorrect(result.outcome) ? 'ok' : 'ko'}`} role="status">
            <strong>{isCorrect(result.outcome) ? '¡Correcto!' : 'Pas tout à fait…'}</strong>
            {REMARKS[result.outcome] && <p>{REMARKS[result.outcome]}</p>}
            <p lang="es">
              Réponse : <strong>{fullAnswer}</strong>
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={() => onDone(result)}>
            Continuer
          </button>
        </div>
      )}
    </section>
  )
}
