import { useEffect, useRef, useState } from 'react'
import type { Engine, SessionSummary } from '../../app/engine'
import { expandFailedDirect, reinsertLater, type SessionStep } from '../../session/compose'
import { NO_SPEECH, type Speech } from '../../speech'
import { ChallengeStep } from '../challenges/ChallengeStep'
import { DiscoverCard } from '../exercises/DiscoverCard'
import { ExerciseCard, type CardExercise, type ExerciseResult } from '../exercises/ExerciseCard'
import { playableExercise } from '../exercises/task'
import type { AiConnector } from '../../ai/types'
import { Icon } from '../components/Icon'
import { useAi } from '../useAi'
import { useBackInterceptor } from '../useNavigation'
import { useVoice } from '../useVoice'
import { SceneScreen } from './SceneScreen'

interface Props {
  engine: Engine
  onFinish: (summary: SessionSummary) => void
  /** « Quitter » : la session reste ouverte et pourra être reprise aujourd'hui. */
  onPause: () => void
  /** Reconnaissance et synthèse vocales (absentes par défaut). */
  speech?: Speech
  now?: () => Date
  /** Mode IA : correction fine des réponses incertaines, si une clé est enregistrée. */
  connectAi?: AiConnector
}

interface RunningSession {
  id: string
  steps: SessionStep[]
  nudgeHint: boolean
}

/** Délai avant de mettre l'indice en avant, en rampe et en session allégée (spec § 5.5 et 5.6). */
export const NUDGE_MS = 5_000

const currentDate = () => new Date()

export function SessionScreen({ engine, onFinish, onPause, speech = NO_SPEECH, now = currentDate, connectAi }: Props) {
  const [session, setSession] = useState<RunningSession | null>(null)
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const started = useRef(false)
  const busy = useRef(false)
  const finishing = useRef(false)
  /** Dernier enregistrement en cours (réponse, découverte, progression). */
  const pending = useRef<Promise<unknown>>(Promise.resolve())
  /** Étapes à suivre une fois l'étape courante enregistrée (avec une éventuelle réinsertion). */
  const nextSteps = useRef<SessionStep[] | null>(null)
  const reinserted = useRef(new Set<string>())
  const voice = useVoice(engine, speech)
  const { ai } = useAi(engine, connectAi)
  /** « Quitter », tel que défini une fois la session chargée ; avant, le retour revient simplement à l'accueil. */
  const quitRef = useRef<() => void>(onPause)
  // Le bouton retour d'Android fait comme « Quitter » : la session est mise en pause (redesign § 4.3).
  useBackInterceptor(() => quitRef.current())

  useEffect(() => {
    if (started.current) return
    started.current = true
    engine.startSession(now()).then(
      (opened) => {
        setSession({ id: opened.sessionId, steps: opened.steps, nudgeHint: opened.nudgeHint })
        setIndex(opened.index)
      },
      () => setFailed(true),
    )
  }, [engine, now])

  if (failed) {
    return (
      <main className="screen">
        <section className="card stack">
          <h2>Impossible de préparer la session</h2>
          <p className="muted">Ta progression n’est pas perdue. Réessaie dans un instant.</p>
          <button type="button" className="btn btn-primary" onClick={onPause}>
            Retour à l’accueil
          </button>
        </section>
      </main>
    )
  }

  // La première carte attend les réglages : elle doit savoir si elle démarre à voix haute.
  if (session === null || !voice.loaded) {
    return (
      <main className="screen">
        <p className="muted">Préparation de la session…</p>
      </main>
    )
  }

  const track = <T,>(work: Promise<T>): Promise<T> => {
    pending.current = work.catch(() => {})
    return work
  }

  /** Termine la session une seule fois ; en cas d'échec, retour à l'accueil (elle sera close plus tard). */
  const finish = async () => {
    if (finishing.current) return
    finishing.current = true
    try {
      onFinish(await engine.finishSession(session.id, now()))
    } catch {
      onPause()
    }
  }

  /**
   * « Quitter » : attend la fin de l'enregistrement en cours, puis revient à l'accueil.
   * Si la dernière carte vient d'être répondue, il n'y a rien à reprendre : on affiche le bilan.
   */
  const quit = async () => {
    await pending.current
    if (nextSteps.current !== null && index + 1 >= nextSteps.current.length) {
      await finish()
    } else {
      onPause()
    }
  }
  quitRef.current = () => void quit()

  /**
   * Mémorise la suite de la session : après une interruption, on reprendra à l'étape suivante.
   * Le moteur peut retirer des révisions si la session a pris du retard (spec § 5.3, étape 7).
   */
  const record = async (steps: SessionStep[]) => {
    nextSteps.current = steps
    try {
      nextSteps.current = await engine.saveProgress(session.id, steps, index + 1)
    } catch {
      // Progression non enregistrée : on garde la suite telle quelle.
    }
  }

  /** Passe à l'étape suivante une fois l'étape courante enregistrée. Empêche les doubles clics. */
  const moveOn = async () => {
    if (busy.current || finishing.current) return
    busy.current = true
    try {
      await pending.current
      const steps = nextSteps.current ?? session.steps
      nextSteps.current = null
      if (index + 1 >= steps.length) {
        await finish()
      } else {
        setSession({ ...session, steps })
        setIndex(index + 1)
      }
    } finally {
      busy.current = false
    }
  }

  if (session.steps.length === 0) {
    return (
      <main className="screen">
        <section className="card stack">
          <h2>Rien à faire pour l’instant</h2>
          <p className="muted">Tout est à jour. Reviens demain !</p>
          <button type="button" className="btn btn-primary" onClick={() => void quit()}>
            Retour
          </button>
        </section>
      </main>
    )
  }

  const step = session.steps[index]
  const total = session.steps.length

  // La scène d'étape remplace le défi du jour : elle se joue comme depuis l'accueil, puis le bilan.
  const challenge = step.kind === 'challenge' ? step.challenge : undefined
  if (challenge?.kind === 'scene') {
    return (
      <SceneScreen
        engine={engine}
        speech={speech}
        stageId={challenge.stageId}
        onDone={() => void moveOn()}
        doneLabel="Voir le bilan"
        now={now}
        connectAi={connectAi}
      />
    )
  }

  const progressBar = (
    <div className="session-top">
      <button type="button" className="icon-btn" aria-label="Quitter" onClick={() => void quit()}>
        <Icon name="close" />
      </button>
      <div className="progress" role="progressbar" aria-label="Avancement de la session" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
        <div style={{ width: `${(index / total) * 100}%` }} />
      </div>
      <span className="session-count" aria-hidden="true">
        {index + 1} / {total}
      </span>
    </div>
  )

  if (challenge) {
    return (
      <main className="screen session">
        {progressBar}
        <ChallengeStep
          key={index}
          engine={engine}
          sessionId={session.id}
          challenge={challenge}
          voice={voice}
          onDone={() => void moveOn()}
          now={now}
        />
      </main>
    )
  }

  if (step.kind === 'challenge') return null
  const item = engine.content.itemsById.get(step.itemId)!

  const onDiscovered = () => {
    if (busy.current) return
    track(
      (async () => {
        await engine.discover(step.itemId, now())
        await record(session.steps)
      })(),
    )
    void moveOn()
  }

  const onCheck = (exercise: CardExercise) => (result: ExerciseResult) =>
    track(
      (async () => {
        const rating = await engine.answer(
          { sessionId: session.id, itemId: step.itemId, exercise, ...result, person: step.kind === 'exercise' ? step.person : undefined },
          now(),
        )
        let steps = session.steps
        if (rating === 1 && step.kind === 'exercise' && step.direct) {
          // Rappel direct raté : la fiche de découverte, puis le parcours normal (spec § 5.4).
          reinserted.current.add(step.itemId)
          steps = expandFailedDirect(steps, index, step)
        } else if (rating === 1 && step.kind === 'exercise' && !reinserted.current.has(step.itemId)) {
          reinserted.current.add(step.itemId)
          steps = reinsertLater(steps, index, step)
        }
        await record(steps)
        return rating
      })(),
    )

  const verb = item.verb ? engine.content.verbsById.get(item.verb.verbId) : undefined
  // Exercice jouable : celui de l'étape, ou celui du palier inférieur si le contenu manque.
  const exercise: CardExercise = step.kind === 'exercise' ? playableExercise(item, step.exercise, verb) : 'word'

  return (
    <main className="screen session">
      {progressBar}
      {step.kind === 'discover' ? (
        <DiscoverCard key={index} item={item} onDone={onDiscovered} say={voice.say} verb={verb} />
      ) : (
        <ExerciseCard
          key={index}
          item={item}
          exercise={exercise}
          verb={verb}
          person={step.person}
          onCheck={onCheck(exercise)}
          onNext={() => void moveOn()}
          nudgeHintAfterMs={session.nudgeHint ? NUDGE_MS : undefined}
          listen={voice.listen}
          startWithKeyboard={voice.voiceBlocked}
          onVoiceFailure={voice.onVoiceFailure}
          say={voice.say}
          judge={ai?.judge}
        />
      )}
    </main>
  )
}
