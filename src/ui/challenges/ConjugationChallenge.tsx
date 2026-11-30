import { useRef, useState } from 'react'
import { challengeCorrect, comboOf, conjugationTally, type TimedAnswer } from '../../challenges/scores'
import type { Item, Person, Verb } from '../../content/types'
import { sceneLineRating } from '../../journey/journey'
import { ExerciseCard, type ExerciseResult } from '../exercises/ExerciseCard'
import type { VoiceTools } from '../useVoice'

export interface PlayableForm {
  item: Item
  verb: Verb
  person: Person
}

interface Props {
  forms: PlayableForm[]
  voice: VoiceTools
  /** Les 10 formes sont jouées : réponses dans l'ordre. */
  onEnd: (answers: TimedAnswer[]) => void
}

/**
 * Contre-la-montre conjugaison (spec § 7) : les formes défilent sur la carte de conjugaison
 * habituelle. Le score ne touche ni FSRS ni les paliers.
 */
export function ConjugationChallenge({ forms, voice, onEnd }: Props) {
  const [index, setIndex] = useState(0)
  const answers = useRef<TimedAnswer[]>([])
  const [tally, setTally] = useState({ score: 0, streak: 0 })
  const form = forms[index]
  const combo = comboOf(tally.streak)

  const onCheck = async (result: ExerciseResult) => {
    answers.current[index] = { correct: challengeCorrect(result.outcome, result.hint), ms: result.ms }
    setTally(conjugationTally(answers.current))
    return sceneLineRating(result.outcome, result.hint)
  }

  const onNext = () => {
    if (index + 1 < forms.length) setIndex(index + 1)
    else onEnd(answers.current)
  }

  return (
    <>
      <div className="challenge-bar">
        <span>
          Forme {index + 1} / {forms.length}
        </span>
        {combo > 1 && <span className="combo">Combo ×{combo}</span>}
        <strong aria-live="polite">{tally.score} pts</strong>
      </div>
      <ExerciseCard
        key={index}
        item={form.item}
        exercise="conjugation"
        verb={form.verb}
        person={form.person}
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
