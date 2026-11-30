import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChallengeOutcome, Engine } from '../../app/engine'
import type { ScoredChallenge } from '../../challenges/rotation'
import {
  BURST_MS,
  CONJUGATION_TARGET_MS,
  conjugationTally,
  EXPRESS_LINE_MS,
  expressScore,
  type BurstWord,
  type TimedAnswer,
} from '../../challenges/scores'
import { themeLabel } from '../../content/themes'
import type { VoiceTools } from '../useVoice'
import { BurstChallenge } from './BurstChallenge'
import { ConjugationChallenge, type PlayableForm } from './ConjugationChallenge'
import { ExpressChallenge } from './ExpressChallenge'

interface Props {
  engine: Engine
  sessionId: string
  challenge: ScoredChallenge
  voice: VoiceTools
  /** Défi fini (ou passé) : la session continue vers le bilan. */
  onDone: () => void
  now?: () => Date
  /** Horloge de la rafale, en millisecondes (injectable pour les tests). */
  clock?: () => number
}

type Phase =
  | { name: 'intro' }
  | { name: 'play' }
  | { name: 'saving' }
  /** `outcome` absent : le score n'a pas pu être enregistré. */
  | { name: 'result'; score: number; outcome?: ChallengeOutcome; missed: string[] }

const TITLES: Record<ScoredChallenge['kind'], string> = {
  burst: 'Rafale',
  conjugation: 'Contre-la-montre',
  express: 'Scène express',
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** Score affiché : des mots pour la rafale, des points sinon. */
export const scoreText = (kind: ScoredChallenge['kind'], score: number) => plural(score, kind === 'burst' ? 'mot' : 'point')

function recordLine(score: number, outcome?: ChallengeOutcome): string {
  if (!outcome) return 'Score non enregistré : il ne comptera pas dans tes records.'
  if (outcome.previousBest === undefined) return 'Premier essai : c’est ton record.'
  if (score > outcome.previousBest) return `Nouveau record ! L’ancien était de ${outcome.previousBest}.`
  if (score === outcome.previousBest) return `Tu égales ton record (${outcome.best}).`
  return `Ton record : ${outcome.best}.`
}

/** Les derniers essais en petites barres, le plus récent à droite (spec § 7, tendance). */
function Trend({ scores }: { scores: number[] }) {
  const max = Math.max(1, ...scores)
  return (
    <figure className="trend">
      <figcaption className="muted">Tes {scores.length} derniers essais</figcaption>
      <ol aria-label={`Scores : ${scores.join(', ')}`}>
        {scores.map((score, i) => (
          <li key={i} className={i === scores.length - 1 ? 'last' : undefined}>
            <span style={{ height: `${Math.max(4, (score / max) * 100)}%` }} />
            <small>{score}</small>
          </li>
        ))}
      </ol>
    </figure>
  )
}

/** Contenu du défi retiré depuis la composition de la session : on passe au bilan. */
function Unavailable({ onDone }: { onDone: () => void }) {
  return (
    <section className="card stack">
      <h2>Défi indisponible</h2>
      <p className="muted">Le contenu de ce défi a changé depuis le début de la session.</p>
      <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
        Voir le bilan
      </button>
    </section>
  )
}

/** Défi de fin de session : présentation, jeu, puis score, record et tendance (spec § 7). */
export function ChallengeStep({ engine, sessionId, challenge, voice, onDone, now = () => new Date(), clock }: Props) {
  const [phase, setPhase] = useState<Phase>({ name: 'intro' })
  const { content } = engine
  const saving = useRef(false)
  const startRef = useRef<HTMLButtonElement>(null)
  useEffect(() => startRef.current?.focus(), [])

  const end = useCallback(
    (score: number, missed: string[] = []) => {
      if (saving.current) return
      saving.current = true
      setPhase({ name: 'saving' })
      engine.finishChallenge(sessionId, challenge, score, now()).then(
        (outcome) => setPhase({ name: 'result', score, outcome, missed }),
        () => setPhase({ name: 'result', score, missed }),
      )
    },
    [engine, sessionId, challenge, now],
  )

  const labelOf = (itemId: string) => content.itemsById.get(itemId)?.es ?? itemId
  const scene = challenge.kind === 'express' ? content.scenesByStage.get(challenge.stageId) : undefined

  const onBurstEnd = useCallback(
    (found: string[]) => {
      if (challenge.kind !== 'burst') return
      const missed = challenge.known.filter((id) => !found.includes(id)).slice(0, 8)
      end(found.length, missed)
    },
    [challenge, end],
  )

  if (phase.name === 'intro') {
    return (
      <section className="card stack">
        <span className="eyebrow">Défi du jour</span>
        <h1>{TITLES[challenge.kind]}</h1>
        {challenge.kind === 'burst' && (
          <>
            <p>
              Thème : <strong>{themeLabel(challenge.tag)}</strong>
            </p>
            <p className="muted">
              {BURST_MS / 1000} secondes pour citer un maximum de mots de ce thème en espagnol, un par un. 1 point par mot juste.
            </p>
          </>
        )}
        {challenge.kind === 'conjugation' && (
          <p className="muted">
            {challenge.forms.length} formes à conjuguer. 10 points par forme juste, ×2 dès 3 justes d’affilée, ×3 dès 6, et 1 point
            par seconde d’avance sous {CONJUGATION_TARGET_MS / 1000} s.
          </p>
        )}
        {challenge.kind === 'express' && (
          <>
            <p>
              Scène : <strong lang="es">{scene?.title}</strong>
            </p>
            <p className="muted">
              Rejoue la scène, {EXPRESS_LINE_MS / 1000} secondes par réplique. 10 points par réplique juste à temps, et 1 point par
              seconde d’avance.
            </p>
          </>
        )}
        <button ref={startRef} type="button" className="btn btn-primary btn-block" onClick={() => setPhase({ name: 'play' })}>
          C’est parti
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Passer le défi
        </button>
      </section>
    )
  }

  if (phase.name === 'saving') return <p className="muted">Enregistrement…</p>

  if (phase.name === 'result') {
    return (
      <section className="card stack" role="status">
        <span className="eyebrow">{TITLES[challenge.kind]}</span>
        <h1>{scoreText(challenge.kind, phase.score)}</h1>
        <p>{recordLine(phase.score, phase.outcome)}</p>
        {phase.outcome && phase.outcome.recent.length > 1 && <Trend scores={phase.outcome.recent} />}
        {phase.missed.length > 0 && (
          <p>
            Tu aurais aussi pu dire : <span lang="es">{phase.missed.map(labelOf).join(', ')}</span>.
          </p>
        )}
        <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
          Voir le bilan
        </button>
      </section>
    )
  }

  if (challenge.kind === 'burst') {
    const words: BurstWord[] = challenge.itemIds.flatMap((itemId) => {
      const item = content.itemsById.get(itemId)
      return item ? [{ itemId, answers: [item.es, ...item.accept] }] : []
    })
    if (words.length === 0) return <Unavailable onDone={onDone} />
    return (
      <BurstChallenge
        words={words}
        labelOf={labelOf}
        listen={voice.listen}
        startWithKeyboard={voice.voiceBlocked}
        onVoiceFailure={voice.onVoiceFailure}
        onEnd={onBurstEnd}
        clock={clock}
      />
    )
  }

  if (challenge.kind === 'conjugation') {
    const forms: PlayableForm[] = challenge.forms.flatMap(({ itemId, person }) => {
      const item = content.itemsById.get(itemId)
      const verb = item?.verb ? content.verbsById.get(item.verb.verbId) : undefined
      return item && verb ? [{ item, verb, person }] : []
    })
    if (forms.length === 0) return <Unavailable onDone={onDone} />
    return <ConjugationChallenge forms={forms} voice={voice} onEnd={(answers: TimedAnswer[]) => end(conjugationTally(answers).score)} />
  }

  if (!scene) return <Unavailable onDone={onDone} />
  return <ExpressChallenge scene={scene} voice={voice} onEnd={(lines) => end(expressScore(lines))} />
}
