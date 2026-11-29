import { useEffect, useRef, useState } from 'react'
import type { Engine, SessionSummary } from '../../app/engine'
import { reinsertLater, type SessionStep } from '../../session/compose'
import { DiscoverCard } from '../exercises/DiscoverCard'
import { ExerciseCard, type CardExercise, type ExerciseResult } from '../exercises/ExerciseCard'

interface Props {
  engine: Engine
  onFinish: (summary: SessionSummary) => void
  now?: () => Date
}

interface RunningSession {
  id: string
  steps: SessionStep[]
}

export function SessionScreen({ engine, onFinish, now = () => new Date() }: Props) {
  const [session, setSession] = useState<RunningSession | null>(null)
  const [index, setIndex] = useState(0)
  const busy = useRef(false)
  const finishing = useRef(false)
  const pending = useRef<Promise<unknown>>(Promise.resolve())
  const started = useRef(false)
  const reinserted = useRef(new Set<string>())

  useEffect(() => {
    if (started.current) return
    started.current = true
    void engine.startSession(now()).then(({ sessionId, steps }) => setSession({ id: sessionId, steps }))
  }, [engine, now])

  if (session === null) {
    return (
      <main className="screen">
        <p className="muted">Préparation de la session…</p>
      </main>
    )
  }

  /** Termine la session une seule fois, même en cas de double appui. */
  const finish = async () => {
    if (finishing.current) return
    finishing.current = true
    let summary: SessionSummary
    try {
      summary = await engine.finishSession(session.id, now())
    } catch (error) {
      finishing.current = false
      throw error
    }
    onFinish(summary)
  }

  /** « Quitter » / « Retour » : attend la fin de l'enregistrement en cours, puis termine la session. */
  const quit = async () => {
    await pending.current.catch(() => {})
    await finish()
  }

  /** Passe à l'étape suivante, ou termine la session. Empêche les doubles clics. */
  const advance = async (work: () => Promise<SessionStep[]>) => {
    if (busy.current || finishing.current) return
    busy.current = true
    const run = (async () => {
      const steps = await work()
      if (index + 1 >= steps.length) {
        await finish()
      } else {
        setSession({ ...session, steps })
        setIndex(index + 1)
      }
    })()
    pending.current = run
    try {
      await run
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

  const onDiscovered = () =>
    advance(async () => {
      await engine.discover(step.itemId, now())
      return session.steps
    })

  const onAnswered = (exercise: CardExercise, result: ExerciseResult) =>
    advance(async () => {
      const rating = await engine.answer(
        { sessionId: session.id, itemId: step.itemId, exercise, ...result, input: 'keyboard' },
        now(),
      )
      if (rating === 1 && step.kind === 'exercise' && !reinserted.current.has(step.itemId)) {
        reinserted.current.add(step.itemId)
        return reinsertLater(session.steps, index, step)
      }
      return session.steps
    })

  const exercise: CardExercise = step.kind === 'exercise' && step.exercise === 'cloze' && item.cloze?.length ? 'cloze' : 'word'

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
        <DiscoverCard key={index} item={item} onDone={() => void onDiscovered()} />
      ) : (
        <ExerciseCard key={index} item={item} exercise={exercise} onDone={(result) => void onAnswered(exercise, result)} />
      )}
    </main>
  )
}
