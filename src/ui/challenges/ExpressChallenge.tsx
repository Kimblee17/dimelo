import { useRef, useState } from 'react'
import { challengeCorrect, EXPRESS_LINE_MS, expressScore, type TimedAnswer } from '../../challenges/scores'
import type { Scene } from '../../content/types'
import { sceneLineRating } from '../../journey/journey'
import type { RatingValue } from '../../shared/types'
import { ExerciseCard, type ExerciseResult } from '../exercises/ExerciseCard'
import { sceneLineItem } from '../screens/SceneScreen'
import type { VoiceTools } from '../useVoice'

interface Props {
  scene: Scene
  voice: VoiceTools
  /** Toutes les répliques sont jouées : réponses dans l'ordre. */
  onEnd: (lines: TimedAnswer[]) => void
}

/** Scène express (spec § 7) : une scène réussie rejouée, 20 s par réplique. */
export function ExpressChallenge({ scene, voice, onEnd }: Props) {
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [score, setScore] = useState(0)
  const lines = useRef<TimedAnswer[]>([])

  const onCheck = async (result: ExerciseResult): Promise<RatingValue> => {
    const correct = challengeCorrect(result.outcome, result.hint)
    lines.current[index] = { correct, ms: result.ms }
    setAnswered(true)
    setScore(expressScore(lines.current))
    const rating = sceneLineRating(result.outcome, result.hint)
    // Juste mais hors délai : la carte dit « Un peu lent », sans point.
    return correct && result.ms > EXPRESS_LINE_MS ? (Math.min(rating, 2) as RatingValue) : rating
  }

  const onNext = () => {
    if (index + 1 < scene.lines.length) {
      setAnswered(false)
      setIndex(index + 1)
    } else {
      onEnd(lines.current)
    }
  }

  return (
    <>
      <div className="challenge-bar">
        <span>
          Réplique {index + 1} / {scene.lines.length}
        </span>
        <strong aria-live="polite">{score} pts</strong>
      </div>
      <div className="countdown countdown-express" aria-hidden="true">
        <div
          key={index}
          className="countdown-run"
          style={{ animationDuration: `${EXPRESS_LINE_MS}ms`, animationPlayState: answered ? 'paused' : 'running' }}
        />
      </div>
      <ExerciseCard
        key={index}
        item={sceneLineItem(scene, index)}
        exercise="situation"
        variant={0}
        onCheck={onCheck}
        onNext={onNext}
        listen={voice.listen}
        startWithKeyboard={voice.voiceBlocked}
        onVoiceFailure={voice.onVoiceFailure}
        say={voice.say}
        practice={false}
      />
    </>
  )
}
