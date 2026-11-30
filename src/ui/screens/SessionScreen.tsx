import { useEffect, useRef, useState } from 'react'
import type { Engine, SessionSummary } from '../../app/engine'
import { reinsertLater, type SessionStep } from '../../session/compose'
import { NO_SPEECH, type Speech, type SpeechFailure } from '../../speech'
import { DiscoverCard } from '../exercises/DiscoverCard'
import { ExerciseCard, type CardExercise, type ExerciseResult } from '../exercises/ExerciseCard'
import { playableExercise } from '../exercises/task'

interface Props {
  engine: Engine
  onFinish: (summary: SessionSummary) => void
  /** « Quitter » : la session reste ouverte et pourra être reprise aujourd'hui. */
  onPause: () => void
  /** Reconnaissance et synthèse vocales (absentes par défaut). */
  speech?: Speech
  now?: () => Date
}

interface RunningSession {
  id: string
  steps: SessionStep[]
  nudgeHint: boolean
}

/** Délai avant de mettre l'indice en avant, en rampe et en session allégée (spec § 5.5 et 5.6). */
export const NUDGE_MS = 5_000

/** Échecs qui se reproduiraient à chaque carte ; « rien entendu » n'en fait pas partie. */
const DURABLE_FAILURES = new Set<SpeechFailure>(['denied', 'no-mic', 'unavailable', 'network'])

const currentDate = () => new Date()

export function SessionScreen({ engine, onFinish, onPause, speech = NO_SPEECH, now = currentDate }: Props) {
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
  /** Répondre à voix haute : réglage activé et navigateur compatible. */
  const [voice, setVoice] = useState(false)
  /** Vitesse de lecture des réponses, ou null si l'audio est coupé ou sans voix es-ES. */
  const [audioRate, setAudioRate] = useState<number | null>(null)
  /**
   * La voix a échoué durablement (micro refusé, pas de micro, pas de réseau, indisponible) :
   * les cartes suivantes démarrent au clavier. La préférence n'est pas modifiée (spec § 12) :
   * on retente à la session suivante.
   */
  const [voiceBlocked, setVoiceBlocked] = useState(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    // Sans réglages lisibles, la session se fait au clavier et sans audio.
    const settings = engine.getSettings().catch(() => null)
    void settings
      .then(async (value) => {
        if (value?.audio && (await speech.speaker.ready())) setAudioRate(value.ttsRate)
      })
      .catch(() => {}) // Une erreur d'audio ne doit jamais remonter : la session se fait sans lecture.
    Promise.all([engine.startSession(now()), settings]).then(
      ([opened, value]) => {
        setVoice(value?.voice === true && speech.recognizer.supported)
        setSession({ id: opened.sessionId, steps: opened.steps, nudgeHint: opened.nudgeHint })
        setIndex(opened.index)
      },
      () => setFailed(true),
    )
  }, [engine, now, speech])

  // En quittant l'écran, la lecture en cours s'arrête.
  useEffect(() => () => speech.speaker.cancel(), [speech])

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

  if (session === null) {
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

  /** Mémorise la suite de la session : après une interruption, on reprendra à l'étape suivante. */
  const record = async (steps: SessionStep[]) => {
    nextSteps.current = steps
    await engine.saveProgress(session.id, steps, index + 1).catch(() => {})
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
  const item = engine.content.itemsById.get(step.itemId)!
  const total = session.steps.length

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
        if (rating === 1 && step.kind === 'exercise' && !reinserted.current.has(step.itemId)) {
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
  const say = audioRate === null ? undefined : (text: string) => speech.speaker.speak(text, audioRate)
  // On coupe la lecture avant d'écouter : le micro ne doit pas entendre l'app.
  const listen = voice
    ? () => {
        speech.speaker.cancel()
        return speech.recognizer.listen()
      }
    : undefined
  const onVoiceFailure = (reason: SpeechFailure) => {
    if (DURABLE_FAILURES.has(reason)) setVoiceBlocked(true)
  }

  return (
    <main className="screen">
      <div className="session-top">
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <div style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => void quit()}>
          Quitter
        </button>
      </div>
      {step.kind === 'discover' ? (
        <DiscoverCard key={index} item={item} onDone={onDiscovered} say={say} verb={verb} />
      ) : (
        <ExerciseCard
          key={index}
          item={item}
          exercise={exercise}
          verb={verb}
          person={step.kind === 'exercise' ? step.person : undefined}
          onCheck={onCheck(exercise)}
          onNext={() => void moveOn()}
          nudgeHintAfterMs={session.nudgeHint ? NUDGE_MS : undefined}
          listen={listen}
          startWithKeyboard={voiceBlocked}
          onVoiceFailure={onVoiceFailure}
          say={say}
        />
      )}
    </main>
  )
}
