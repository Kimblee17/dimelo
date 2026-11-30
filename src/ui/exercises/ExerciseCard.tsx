import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { hintFor } from '../../checker/hint'
import type { Item, Person, Verb } from '../../content/types'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../../shared/types'
import { SpeechError, type Listening, type SpeechFailure } from '../../speech'
import { AccentBar } from '../components/AccentBar'
import { buildTask, type Prompt, type TaskVerdict } from './task'

export type { CardExercise } from './task'

export interface ExerciseResult {
  outcome: Outcome
  ms: number
  hint: HintLevel
  input: InputMode
}

interface Props {
  item: Item
  /** Exercice demandé ; la carte redescend d'un palier si le contenu manque. */
  exercise: ExerciseType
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
  /** Conjugaison : verbe de l'item et personne interrogée. */
  verb?: Verb
  person?: Person
  /** Phrase à trous, phrase ou situation à utiliser ; tirée au hasard si absent. */
  variant?: number
  /** Horloge en millisecondes (injectable pour les tests). */
  clock?: () => number
  /**
   * Entraînement (par défaut) : l'item reviendra, les remarques le disent. À `false` (réplique de
   * scène), rien ne revient : les remarques ne le promettent pas.
   */
  practice?: boolean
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
function hardReason(result: ExerciseResult, practice: boolean): string {
  if (result.outcome === 'typo') return result.input === 'voice' ? 'Attention à la prononciation.' : 'Attention à l’orthographe.'
  if (result.outcome === 'article') return 'Attention à l’article.'
  if (result.outcome === 'self-hard') return practice ? 'À peu près : elle reviendra bientôt.' : 'À peu près.'
  if (result.hint > 0) return practice ? 'Trouvé avec un indice : il reviendra bientôt.' : 'Trouvé avec un indice.'
  return practice ? 'Un peu lent : il reviendra bientôt.' : 'Un peu lent.'
}

function remark(result: ExerciseResult, rating: RatingValue, missing: string[], practice: boolean): string | undefined {
  if (rating === 2) return hardReason(result, practice)
  if (result.outcome === 'accent') return 'Attention aux accents.'
  if (result.outcome === 'skipped') return practice ? 'Voici la réponse. Elle reviendra un peu plus loin.' : 'Voici la réponse.'
  if (missing.length > 0) return `Il manquait : ${missing.map((word) => `« ${word} »`).join(', ')}.`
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

/** Consigne de l'exercice. */
function PromptView({ prompt, say }: { prompt: Prompt; say?: (text: string) => void }) {
  switch (prompt.kind) {
    case 'cloze':
      return (
        <div>
          <span className="eyebrow">Complète la phrase</span>
          <p className="prompt prompt-es" lang="es">
            {prompt.before}
            <span className="blank" aria-label="mot manquant" />
            {prompt.after}
          </p>
          <p className="muted">{prompt.fr}</p>
        </div>
      )
    case 'conjugation':
      return (
        <div>
          <span className="eyebrow">Conjugue</span>
          <p className="prompt prompt-es" lang="es">
            {prompt.infinitive}
          </p>
          <p className="conj-person">
            <strong lang="es">{prompt.person}</strong> · {prompt.tense}
          </p>
          <p className="muted">{prompt.fr}</p>
        </div>
      )
    case 'sentence':
      return (
        <div>
          <span className="eyebrow">Traduis la phrase</span>
          <p className="prompt">{prompt.fr}</p>
        </div>
      )
    case 'situation':
      return (
        <div className="stack-tight">
          <span className="eyebrow">Réponds</span>
          <div className="npc">
            <p lang="es">« {prompt.npc} »</p>
            {say && (
              <button type="button" className="btn btn-ghost" onClick={() => say(prompt.npc)}>
                Réécouter
              </button>
            )}
          </div>
          <p className="prompt prompt-instruction">{prompt.instruction}</p>
        </div>
      )
    default:
      return (
        <div>
          <span className="eyebrow">Dis-le en espagnol</span>
          <p className="prompt">{prompt.fr}</p>
          {prompt.withArticle && <p className="muted">avec l’article (el / la)</p>}
        </div>
      )
  }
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
  verb,
  person,
  variant,
  clock = () => performance.now(),
  practice = true,
}: Props) {
  const [task] = useState(() => buildTask(item, exercise, { verb, person, variant: variant ?? Math.floor(Math.random() * 1000) }))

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
  /** Réponse incertaine (phrase, situation) : l'utilisateur se juge en voyant le modèle (spec § 4.1, règle 6). */
  const [judging, setJudging] = useState<{ ms: number; input: InputMode; given: string } | null>(null)
  const [missing, setMissing] = useState<string[]>([])
  /**
   * Phrase ou situation dictée jugée fausse : la reconnaissance s'arrête à la première pause, la
   * réponse est peut-être coupée. Elle n'est pas notée ; on montre ce qui a été entendu (spec § 4.1, « Voix »).
   */
  const [retry, setRetry] = useState<string | null>(null)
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

  // Le jugement prend le focus sur le bloc qui montre le modèle, pas sur un choix : Entrée ne juge pas à la place de l'utilisateur.
  const judgeRef = useRef<HTMLDivElement>(null)
  const isJudging = judging !== null
  useEffect(() => {
    if (isJudging) judgeRef.current?.focus()
  }, [isJudging])

  useEffect(() => {
    if (nudgeHintAfterMs === undefined) return
    const timer = setTimeout(() => setNudge(true), nudgeHintAfterMs)
    return () => clearTimeout(timer)
  }, [nudgeHintAfterMs])

  // Quitter la carte arrête l'écoute en cours.
  useEffect(() => () => listeningRef.current?.cancel(), [])

  // Une situation fait entendre la réplique du personnage dès l'affichage, ou dès que l'audio est prêt.
  const canSay = say !== undefined
  useEffect(() => {
    if (canSay && task.spokenPrompt) say(task.spokenPrompt)
  }, [canSay, task])

  const elapsed = () => Math.max(0, Math.round(clock() - startedAt - lostMs.current))

  const finish = (outcome: Outcome, input: InputMode, ms = elapsed()) => {
    if (result) return
    const answered: ExerciseResult = { outcome, ms, hint, input }
    setJudging(null)
    setResult(answered)
    say?.(task.answer)
    onCheck(answered).then(setRating, () => setSaveFailed(true))
  }

  /** Réponse vérifiée : notée tout de suite, ou soumise au jugement de l'utilisateur si elle est incertaine. */
  const answerWith = (verdict: TaskVerdict, input: InputMode, given: string) => {
    if (result || judging) return
    setMissing(verdict.missing ?? [])
    if (verdict.outcome === 'uncertain') setJudging({ ms: elapsed(), input, given })
    else finish(verdict.outcome, input)
  }
  // Le résultat de l'écoute arrive plus tard : il doit voir l'état à jour (indice utilisé, réponse déjà donnée).
  const answerRef = useRef(answerWith)
  answerRef.current = answerWith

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
        const spoken = task.checkSpoken(alternatives)
        if (spoken.heard === '') return failed('silence')
        // Le temps de cette écoute reste compté : l'utilisateur a bien réfléchi.
        if (spoken.outcome === 'wrong' && (task.exercise === 'sentence' || task.exercise === 'situation')) {
          return setRetry(spoken.heard)
        }
        setHeard(spoken.heard)
        answerRef.current(spoken, 'voice', spoken.heard)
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
    setRetry(null)
    setMode(next)
  }

  const listenAgain = () => {
    setRetry(null)
    startListening()
  }

  /** Passe au clavier avec la transcription à corriger. */
  const correctByKeyboard = (heardText: string) => {
    switchMode('keyboard')
    setValue(heardText)
  }

  const skip = () => {
    stopListening()
    finish('skipped', mode)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (value.trim() === '') return
    answerWith(task.check(value), 'keyboard', value)
  }

  const insert = (character: string) => {
    const input = inputRef.current
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? value.length
    caret.current = start + character.length
    setValue(value.slice(0, start) + character + value.slice(end))
    input?.focus()
  }

  const showNudge = nudge && hint === 0
  const answering = result === null && judging === null

  const hintLine = hint > 0 && <p className="hint">Indice : {hintFor(task.hintSource, hint)}</p>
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
      <PromptView prompt={task.prompt} say={say} />

      {answering && mode === 'voice' && listen && retry !== null && (
        <div className="stack">
          <div className="feedback pending" role="status" aria-live="polite">
            <p>
              Entendu : « <span lang="es">{retry}</span> »
            </p>
            <p>Ce n’est pas la réponse attendue, ou la fin a été coupée.</p>
          </div>
          <button type="button" className="btn btn-primary btn-block btn-mic" autoFocus onClick={listenAgain}>
            <MicIcon />
            Réessayer
          </button>
          <button type="button" className="btn btn-block" onClick={() => correctByKeyboard(retry)}>
            Corriger au clavier
          </button>
          {hintLine}
          {helpRow}
        </div>
      )}

      {answering && mode === 'voice' && listen && retry === null && (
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

      {answering && mode === 'keyboard' && (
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

      {judging && (
        <div className="stack" role="group" aria-label="Juge ta réponse">
          <div ref={judgeRef} className="feedback pending" tabIndex={-1} role="status" aria-live="polite">
            <strong>Ta réponse diffère du modèle</strong>
            <p>
              Ta réponse : « <span lang="es">{judging.given}</span> »
            </p>
            <p>
              Modèle : <strong lang="es">{task.answer}</strong>
            </p>
            <p>Avais-tu juste ?</p>
          </div>
          <button type="button" className="btn btn-primary btn-block" onClick={() => finish('self-good', judging.input, judging.ms)}>
            J’avais juste
          </button>
          <div className="row">
            <button type="button" className="btn" onClick={() => finish('self-hard', judging.input, judging.ms)}>
              À peu près
            </button>
            <button type="button" className="btn" onClick={() => finish('wrong', judging.input, judging.ms)}>
              Raté
            </button>
          </div>
        </div>
      )}

      {result !== null && (
        <div className="stack">
          <div className={`feedback ${rating ? TONE[rating] : 'pending'}`} role="status" aria-live="polite">
            {rating && <strong>{TITLES[rating]}</strong>}
            {rating && remark(result, rating, missing, practice) && <p>{remark(result, rating, missing, practice)}</p>}
            {saveFailed && <p>Réponse non enregistrée : elle ne comptera pas.</p>}
            {heard !== null && (
              <p>
                Entendu : « <span lang="es">{heard}</span> »
              </p>
            )}
            <p>
              Réponse : <strong lang="es">{task.answer}</strong>
            </p>
          </div>
          <div className="row">
            {say && (
              <button type="button" className="btn" onClick={() => say(task.answer)}>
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
