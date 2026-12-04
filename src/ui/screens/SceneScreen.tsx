import { useEffect, useRef, useState } from 'react'
import type { Engine } from '../../app/engine'
import type { Item, Scene, Stage } from '../../content/types'
import { sceneLineRating } from '../../journey/journey'
import type { RatingValue } from '../../shared/types'
import { NO_SPEECH, type Speech } from '../../speech'
import { ExerciseCard, type ExerciseResult } from '../exercises/ExerciseCard'
import type { AiConnector } from '../../ai/types'
import { useAi } from '../useAi'
import { useVoice } from '../useVoice'
import { Icon } from '../components/Icon'

interface Props {
  engine: Engine
  stageId: string
  /** Scène finie ou abandonnée : retour à l'accueil, ou bilan de la session si elle est le défi du jour. */
  onDone: () => void
  /** Croix « Quitter » pendant la scène ; par défaut, comme `onDone`. */
  onQuit?: () => void
  /** Texte du bouton de sortie une fois la scène jouée. */
  doneLabel?: string
  speech?: Speech
  now?: () => Date
  /** Mode IA : correction fine des réponses incertaines, si une clé est enregistrée. */
  connectAi?: AiConnector
}

/** Une réplique de scène jouée comme une réponse en situation (même carte, mêmes vérifications). */
export function sceneLineItem(scene: Scene, index: number): Item {
  const line = scene.lines[index]
  return {
    id: `scene:${scene.id}:${index}`,
    kind: 'phrase',
    es: line.modelEs,
    fr: line.instructionFr,
    accept: [],
    level: 'A1',
    stageId: scene.stageId,
    tags: [],
    source: 'core',
    situations: [{ promptEs: line.npcEs, promptFr: line.instructionFr, keywords: line.keywords, modelEs: line.modelEs }],
  }
}

type Phase =
  | { name: 'intro' }
  | { name: 'line'; index: number }
  | { name: 'saving' }
  /** `next` : étape ouverte par cette réussite, s'il y en a une avec du contenu. */
  | { name: 'result'; passed: boolean; failures: number; next?: Stage }
  /** Le résultat n'a pas pu être enregistré. */
  | { name: 'error' }

const currentDate = () => new Date()

export function SceneScreen({ engine, stageId, onDone, onQuit = onDone, doneLabel = 'Retour à l’accueil', speech = NO_SPEECH, now = currentDate, connectAi }: Props) {
  const scene = engine.content.scenesByStage.get(stageId)
  const [phase, setPhase] = useState<Phase>({ name: 'intro' })
  const ratings = useRef<RatingValue[]>([])
  /** Enregistrement en cours : un second appui sur « Continuer » ne relance rien. */
  const finishing = useRef(false)
  const voice = useVoice(engine, speech)
  const { ai } = useAi(engine, connectAi)

  // « Commencer » est désactivé tant que les réglages ne sont pas lus : il prend le focus en devenant actif.
  const startRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (voice.loaded) startRef.current?.focus()
  }, [voice.loaded])

  if (!scene) {
    return (
      <main className="screen">
        <section className="card stack">
          <h2>Pas de scène pour cette étape</h2>
          <button type="button" className="btn btn-primary" onClick={onDone}>
            Retour à l’accueil
          </button>
        </section>
      </main>
    )
  }

  const finish = async () => {
    if (finishing.current) return
    finishing.current = true
    setPhase({ name: 'saving' })
    const failures = ratings.current.filter((rating) => rating === 1).length
    let passed: boolean
    try {
      passed = await engine.finishScene(stageId, ratings.current, now())
    } catch {
      setPhase({ name: 'error' })
      return
    }
    let next: Stage | undefined
    if (passed) {
      try {
        const { current } = await engine.journey()
        if (current.stage.id !== stageId && current.state === 'open') next = current.stage
      } catch {
        // La réussite est enregistrée : voyage illisible, on l'annonce sans étape suivante.
      }
    }
    setPhase({ name: 'result', passed, failures, next })
  }

  const replay = () => {
    ratings.current = []
    finishing.current = false
    setPhase({ name: 'line', index: 0 })
  }

  // La scène ne touche ni FSRS ni les paliers : la note est calculée ici.
  const onCheck = (index: number) => async (result: ExerciseResult) => {
    const rating = sceneLineRating(result.outcome, result.hint)
    ratings.current[index] = rating
    return rating
  }

  const onNext = (index: number) => () => {
    if (index + 1 < scene.lines.length) setPhase({ name: 'line', index: index + 1 })
    else void finish()
  }

  return (
    <main className="screen">
      <div className="session-top">
        {(phase.name === 'intro' || phase.name === 'line') && (
          <button type="button" className="icon-btn" aria-label="Quitter" onClick={onQuit}>
            <Icon name="close" />
          </button>
        )}
        <div
          className="progress"
          role="progressbar"
          aria-label="Répliques"
          aria-valuemin={0}
          aria-valuemax={scene.lines.length}
          aria-valuenow={phase.name === 'line' ? phase.index : phase.name === 'intro' ? 0 : scene.lines.length}
        >
          <div style={{ width: `${phase.name === 'line' ? (phase.index / scene.lines.length) * 100 : phase.name === 'intro' ? 0 : 100}%` }} />
        </div>
      </div>

      {phase.name === 'intro' && (
        <section className="card stack">
          <span className="eyebrow">Scène</span>
          <h1 lang="es">{scene.title}</h1>
          <p>{scene.setting}</p>
          <p className="muted">
            {scene.lines.length} répliques. Réussis-en au moins {scene.lines.length - 1} pour réussir la scène.
          </p>
          <button
            ref={startRef}
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => setPhase({ name: 'line', index: 0 })}
            disabled={!voice.loaded}
          >
            Commencer
          </button>
        </section>
      )}

      {phase.name === 'line' && (
        <ExerciseCard
          key={phase.index}
          item={sceneLineItem(scene, phase.index)}
          exercise="situation"
          variant={0}
          onCheck={onCheck(phase.index)}
          onNext={onNext(phase.index)}
          listen={voice.listen}
          startWithKeyboard={voice.voiceBlocked}
          onVoiceFailure={voice.onVoiceFailure}
          say={voice.say}
          practice={false}
          judge={ai?.judge}
        />
      )}

      {phase.name === 'saving' && <p className="muted">Enregistrement…</p>}

      {phase.name === 'result' && (
        <section className="card stack" role="status">
          <span className="eyebrow">Scène</span>
          {phase.passed ? (
            <>
              <h1 lang="es">¡Enhorabuena!</h1>
              <p>
                {phase.next
                  ? `Scène réussie : l’étape ${phase.next.order}, ${phase.next.city}, est ouverte.`
                  : 'Scène réussie ! Les étapes suivantes du voyage arrivent bientôt.'}
              </p>
            </>
          ) : (
            <>
              <h1>Presque !</h1>
              <p>
                {phase.failures} {phase.failures > 1 ? 'répliques ratées' : 'réplique ratée'} : il faut en réussir au moins{' '}
                {scene.lines.length - 1}. Rejoue la scène quand tu veux.
              </p>
            </>
          )}
          {!phase.passed && (
            <button type="button" className="btn btn-block" onClick={replay}>
              Rejouer la scène
            </button>
          )}
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            {doneLabel}
          </button>
        </section>
      )}

      {phase.name === 'error' && (
        <section className="card stack" role="alert">
          <span className="eyebrow">Scène</span>
          <h1>Résultat non enregistré</h1>
          <p>Ta progression n’a pas pu être enregistrée. Rejoue la scène dans un instant.</p>
          <button type="button" className="btn btn-block" onClick={replay}>
            Rejouer la scène
          </button>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            {doneLabel}
          </button>
        </section>
      )}
    </main>
  )
}
