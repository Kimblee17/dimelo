import { useEffect, useRef, useState } from 'react'
import type { Engine } from '../../app/engine'
import { isKnown, shouldStop, type PlacementAnswer, type PlacementResult, type PlacementStage } from '../../placement/placement'
import type { RatingValue } from '../../shared/types'
import { NO_SPEECH, type Speech } from '../../speech'
import { DEFAULT_MS } from '../../srs/rating'
import { ExerciseCard, type ExerciseResult } from '../exercises/ExerciseCard'
import { useVoice } from '../useVoice'
import { Icon } from '../components/Icon'

interface Props {
  engine: Engine
  /** Test fini ou abandonné : retour à l'écran d'origine. */
  onDone: () => void
  /** Libellé du bouton de sortie (résultat, erreur, rien à tester). */
  backLabel?: string
  speech?: Speech
  now?: () => Date
}

type Phase =
  | { name: 'loading' }
  | { name: 'intro' }
  /** Plus rien à tester : tous les items disponibles sont déjà introduits. */
  | { name: 'empty' }
  | { name: 'question'; stage: number; question: number }
  | { name: 'saving' }
  | { name: 'result'; result: PlacementResult }
  | { name: 'error' }

const currentDate = () => new Date()
const defaultMs = (exercise: PlacementAnswer['exercise']) => DEFAULT_MS[exercise]
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/**
 * Test de positionnement (spec § 5.4) : quelques questions par étape, dans l'ordre du voyage,
 * sans chrono visible. Il s'arrête après deux étapes ratées d'affilée.
 */
export function PlacementScreen({ engine, onDone, backLabel = 'Retour à l’accueil', speech = NO_SPEECH, now = currentDate }: Props) {
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [plan, setPlan] = useState<PlacementStage[]>([])
  const answers = useRef<PlacementAnswer[]>([])
  const finishing = useRef(false)
  const voice = useVoice(engine, speech)

  useEffect(() => {
    let active = true
    engine.placementPlan().then(
      (stages) => {
        if (!active) return
        setPlan(stages)
        setPhase(stages.length > 0 ? { name: 'intro' } : { name: 'empty' })
      },
      () => active && setPhase({ name: 'error' }),
    )
    return () => {
      active = false
    }
  }, [engine])

  const finish = async (played: PlacementStage[]) => {
    if (finishing.current) return
    finishing.current = true
    setPhase({ name: 'saving' })
    try {
      setPhase({ name: 'result', result: await engine.finishPlacement(played, answers.current, now()) })
    } catch {
      setPhase({ name: 'error' })
    }
  }

  const total = plan.reduce((sum, stage) => sum + stage.questions.length, 0)
  const asked = phase.name === 'question' ? plan.slice(0, phase.stage).reduce((sum, s) => sum + s.questions.length, 0) + phase.question : 0
  const cityOf = (stageId: string) => engine.content.stages.find((stage) => stage.id === stageId)?.city ?? stageId

  if (phase.name === 'loading' || !voice.loaded) {
    return (
      <main className="screen">
        <p className="muted">Préparation du test…</p>
      </main>
    )
  }

  if (phase.name === 'question') {
    const stage = plan[phase.stage]
    const question = stage.questions[phase.question]
    const item = engine.content.itemsById.get(question.itemId)!
    const verb = item.verb ? engine.content.verbsById.get(item.verb.verbId) : undefined
    const info = engine.content.stages.find((s) => s.id === stage.stageId)

    const onCheck = async (result: ExerciseResult): Promise<RatingValue> => {
      const answer: PlacementAnswer = { itemId: question.itemId, exercise: question.exercise, ...result }
      answers.current.push(answer)
      if (isKnown(answer, defaultMs)) return 3
      return result.outcome === 'wrong' || result.outcome === 'skipped' ? 1 : 2
    }

    const onNext = () => {
      if (phase.question + 1 < stage.questions.length) {
        setPhase({ ...phase, question: phase.question + 1 })
        return
      }
      const played = plan.slice(0, phase.stage + 1)
      const known = new Set(answers.current.filter((answer) => isKnown(answer, defaultMs)).map((answer) => answer.itemId))
      if (phase.stage + 1 >= plan.length || shouldStop(played, known)) void finish(played)
      else setPhase({ name: 'question', stage: phase.stage + 1, question: 0 })
    }

    return (
      <main className="screen">
        <div className="session-top">
          <button type="button" className="icon-btn" aria-label="Quitter" onClick={onDone}>
            <Icon name="close" />
          </button>
          <div className="progress" role="progressbar" aria-label="Questions" aria-valuemin={0} aria-valuemax={total} aria-valuenow={asked}>
            <div style={{ width: `${(asked / total) * 100}%` }} />
          </div>
        </div>
        <p className="muted">
          Étape {info?.order} · {info?.city} — question {phase.question + 1} sur {stage.questions.length}
        </p>
        <ExerciseCard
          key={`${phase.stage}-${phase.question}`}
          item={item}
          exercise={question.exercise}
          verb={verb}
          person={question.person}
          onCheck={onCheck}
          onNext={onNext}
          listen={voice.listen}
          startWithKeyboard={voice.voiceBlocked}
          onVoiceFailure={voice.onVoiceFailure}
          say={voice.say}
          practice={false}
        />
      </main>
    )
  }

  return (
    <main className="screen">
      {phase.name === 'intro' && (
        <section className="card stack">
          <span className="eyebrow">Test de positionnement</span>
          <h1>Tu connais déjà un peu d’espagnol ?</h1>
          <p>
            Quelques mots et une conjugaison par étape, dans l’ordre du voyage. Ce que tu sais déjà est rangé dans tes révisions, et
            les étapes que tu maîtrises s’ouvrent sans passer par leur scène.
          </p>
          <p className="muted">Environ 5 minutes, sans chrono. Le test s’arrête de lui-même quand il devient trop difficile.</p>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={() => setPhase({ name: 'question', stage: 0, question: 0 })}>
            Commencer le test
          </button>
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            Plus tard
          </button>
        </section>
      )}

      {phase.name === 'empty' && (
        <section className="card stack">
          <span className="eyebrow">Test de positionnement</span>
          <h1>Rien à tester</h1>
          <p>Tous les mots disponibles sont déjà dans tes révisions.</p>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            {backLabel}
          </button>
        </section>
      )}

      {phase.name === 'saving' && <p className="muted">Enregistrement…</p>}

      {phase.name === 'result' && (
        <section className="card stack" aria-labelledby="placement-result">
          <span className="eyebrow">Test de positionnement</span>
          <h1 id="placement-result">Test terminé</h1>
          <p role="status">
            {phase.result.knownItemIds.length > 0
              ? `${plural(phase.result.knownItemIds.length, 'élément')} déjà ${phase.result.knownItemIds.length > 1 ? 'connus' : 'connu'} : ${phase.result.knownItemIds.length > 1 ? 'rangés' : 'rangé'} dans tes révisions.`
              : 'Aucun nouveau mot n’était déjà connu : ils arriveront en découverte, au fil des sessions.'}
          </p>
          {phase.result.validatedStages.length > 0 && (
            <p>
              {phase.result.validatedStages.length > 1 ? 'Étapes validées' : 'Étape validée'} :{' '}
              {phase.result.validatedStages.map(cityOf).join(', ')}. Leurs autres mots arriveront directement en rappel.
            </p>
          )}
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            {backLabel}
          </button>
        </section>
      )}

      {phase.name === 'error' && (
        <section className="card stack" role="alert">
          <span className="eyebrow">Test de positionnement</span>
          <h1>Le test n’a pas pu aboutir</h1>
          <p>Le test n’a pas pu être préparé ou enregistré. Réessaie dans un instant.</p>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            {backLabel}
          </button>
        </section>
      )}
    </main>
  )
}
