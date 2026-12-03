import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Engine } from '../../app/engine'
import { AiError, type AiConnector, type Conversation, type ConversationWord, type DebriefResult, type TranscriptLine } from '../../ai/types'
import type { Mission, Stage } from '../../content/types'
import { afterTurn, conversationOver, MAX_LEARNER_TURNS, missionSucceeded, START_PROGRESS, type MissionProgress } from '../../mission/mission'
import { NO_SPEECH, SpeechError, type Listening, type Speech } from '../../speech'
import { AccentBar } from '../components/AccentBar'
import { MicIcon } from '../components/MicIcon'
import { AI_ERRORS, useAi } from '../useAi'
import { useVoice } from '../useVoice'

interface Props {
  engine: Engine
  stageId: string
  connectAi?: AiConnector
  speech?: Speech
  onDone: () => void
  now?: () => Date
}

type Phase =
  | { name: 'loading' }
  | { name: 'unavailable'; reason: string }
  | { name: 'intro' }
  | { name: 'talk' }
  | { name: 'debriefing' }
  /** `debrief` absent : le bilan de l'IA a échoué, on montre seulement les sous-objectifs. */
  | { name: 'result'; succeeded: boolean; debrief?: DebriefResult; saveFailed: boolean }

const currentDate = () => new Date()
const errorText = (error: unknown) => (error instanceof AiError ? AI_ERRORS[error.kind] : AI_ERRORS.unavailable)

/** Promesse rejetée dès l'annulation : on n'attend pas qu'une requête annulée finisse d'échouer. */
const untilAborted = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => {
    if (signal.aborted) reject(new Error('annulé'))
    signal.addEventListener('abort', () => reject(new Error('annulé')))
  })

export function ConversationScreen({ engine, stageId, connectAi, speech = NO_SPEECH, onDone, now = currentDate }: Props) {
  const { loaded, ai } = useAi(engine, connectAi)
  const voice = useVoice(engine, speech)
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [setup, setSetup] = useState<{ mission: Mission; stage: Stage; words: ConversationWord[] } | null>(null)
  const [transcript, setTranscript] = useState<TranscriptLine[]>([])
  const [progress, setProgress] = useState<MissionProgress>(START_PROGRESS)
  const [value, setValue] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [listening, setListening] = useState(false)
  /** Dernière réplique du personnage, annoncée aux lecteurs d'écran. */
  const [announce, setAnnounce] = useState('')
  const conversation = useRef<Conversation | null>(null)
  /** Envoi en cours (annulé par « Terminer ») et conversation telle qu'elle était avant cet envoi. */
  const sending = useRef<{ controller: AbortController; before: TranscriptLine[] } | null>(null)
  /** Bilan en cours (annulé par « Passer le bilan »). */
  const debriefing = useRef<AbortController | null>(null)
  /** Une conversation a déjà été terminée : « Recommencer » recharge les mots (révisions modifiées). */
  const finishedOnce = useRef(false)
  const listeningRef = useRef<Listening | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const finishing = useRef(false)

  useEffect(() => {
    if (!loaded) return
    if (!ai) return setPhase({ name: 'unavailable', reason: 'Active le mode IA dans les réglages (clé API) pour parler avec les personnages.' })
    let active = true
    Promise.all([engine.missions(), engine.conversationWords(stageId)]).then(
      ([missions, words]) => {
        if (!active) return
        const view = missions.find((m) => m.stage.id === stageId)
        if (!view || !view.available) return setPhase({ name: 'unavailable', reason: 'Cette mission n’est pas encore ouverte.' })
        setSetup({ mission: view.mission, stage: view.stage, words })
        setPhase({ name: 'intro' })
      },
      () => {
        if (active) setPhase({ name: 'unavailable', reason: 'Impossible de lire ta progression.' })
      },
    )
    return () => {
      active = false
    }
  }, [loaded, ai, engine, stageId])

  // Quitter l'écran arrête l'écoute et les requêtes en cours.
  useEffect(
    () => () => {
      listeningRef.current?.cancel()
      sending.current?.controller.abort()
      debriefing.current?.abort()
    },
    [],
  )
  // Accolades : `scrollIntoView` peut renvoyer une promesse, qu'un effet ne doit pas renvoyer.
  useEffect(() => {
    void endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [transcript, waiting])

  if (phase.name === 'loading') {
    return (
      <main className="screen">
        <p className="muted">Chargement…</p>
      </main>
    )
  }
  if (phase.name === 'unavailable' || !setup || !ai) {
    return (
      <main className="screen">
        <section className="card stack">
          <h1>Conversation indisponible</h1>
          <p>{phase.name === 'unavailable' ? phase.reason : 'Mode IA indisponible.'}</p>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            Retour à la carte
          </button>
        </section>
      </main>
    )
  }

  const { mission } = setup
  const stepIds = mission.steps.map((step) => step.id)

  const start = async () => {
    let current = setup
    if (finishedOnce.current) {
      // Les révisions du bilan ont changé : d'autres mots peuvent passer en priorité.
      try {
        current = { ...setup, words: await engine.conversationWords(stageId) }
        setSetup(current)
      } catch {
        // On garde les mots du premier chargement.
      }
    }
    conversation.current = ai.converse(current)
    finishing.current = false
    setAnnounce('')
    setTranscript([{ speaker: 'npc', text: mission.openingEs }])
    setProgress(START_PROGRESS)
    setValue('')
    setError(null)
    setPhase({ name: 'talk' })
    voice.say?.(mission.openingEs)
  }

  const finish = async (lines: TranscriptLine[], reached: MissionProgress) => {
    if (finishing.current) return
    finishing.current = true
    listeningRef.current?.cancel()
    if (reached.learnerTurns === 0) return onDone()
    finishedOnce.current = true
    const succeeded = missionSucceeded(reached, stepIds)
    setPhase({ name: 'debriefing' })
    const controller = new AbortController()
    debriefing.current = controller
    let debrief: DebriefResult | undefined
    try {
      debrief = await Promise.race([conversation.current!.debrief(lines, controller.signal), untilAborted(controller.signal)])
    } catch {
      // Bilan raté ou passé : bilan local, sans révision.
      debrief = undefined
    }
    debriefing.current = null
    let saveFailed = false
    try {
      await engine.finishConversation(
        stageId,
        { succeeded, offered: setup.words.map((w) => w.id), used: debrief?.used ?? [], missed: debrief?.missed ?? [] },
        now(),
      )
    } catch {
      saveFailed = true
    }
    setPhase({ name: 'result', succeeded, debrief, saveFailed })
  }

  const send = async (event?: FormEvent) => {
    event?.preventDefault()
    const text = value.trim()
    if (text === '' || waiting || !conversation.current) return
    // Une écoute en cours remplacerait le champ, vidé par l'envoi : on l'arrête.
    listeningRef.current?.cancel()
    listeningRef.current = null
    setListening(false)
    const withLearner: TranscriptLine[] = [...transcript, { speaker: 'learner', text }]
    const controller = new AbortController()
    sending.current = { controller, before: transcript }
    setTranscript(withLearner)
    setValue('')
    setError(null)
    setWaiting(true)
    try {
      const turn = await conversation.current.send(text, controller.signal)
      // « Terminer » pendant l'attente : la réponse est ignorée.
      if (controller.signal.aborted || finishing.current) return
      sending.current = null
      const lines: TranscriptLine[] = [...withLearner, { speaker: 'npc', text: turn.replyEs }]
      const reached = afterTurn(progress, turn, stepIds)
      setTranscript(lines)
      setProgress(reached)
      setWaiting(false)
      setAnnounce(turn.replyEs)
      voice.say?.(turn.replyEs)
      if (conversationOver(reached, stepIds)) void finish(lines, reached)
      else inputRef.current?.focus()
    } catch (reason) {
      if (controller.signal.aborted || finishing.current) return
      sending.current = null
      // La réplique n'a pas été prise en compte : elle revient dans le champ, on peut réessayer.
      setTranscript(transcript)
      setValue(text)
      setWaiting(false)
      setError(errorText(reason))
      inputRef.current?.focus()
    }
  }

  /** « Terminer », toujours possible : un envoi en attente est annulé, sa réplique n'est pas comptée. */
  const end = () => {
    const pending = sending.current
    sending.current = null
    pending?.controller.abort()
    setWaiting(false)
    void finish(pending ? pending.before : transcript, progress)
  }

  const listen = () => {
    if (!voice.listen || listeningRef.current) return
    let session: Listening
    try {
      session = voice.listen()
    } catch {
      return setError('Reconnaissance vocale indisponible : écris ta réponse.')
    }
    listeningRef.current = session
    setListening(true)
    session.result.then(
      (alternatives) => {
        listeningRef.current = null
        setListening(false)
        // La transcription arrive dans le champ : on peut la corriger avant d'envoyer.
        if (alternatives[0]) setValue(alternatives[0])
        inputRef.current?.focus()
      },
      (reason: unknown) => {
        listeningRef.current = null
        setListening(false)
        if (reason instanceof SpeechError && reason.reason === 'aborted') return
        setError('Je n’ai rien entendu : écris ta réponse, ou réessaie.')
      },
    )
  }

  const insert = (character: string) => {
    setValue(value + character)
    inputRef.current?.focus()
  }

  const checklist = (
    <ul className="mission-steps">
      {mission.steps.map((step) => {
        const done = progress.stepsDone.includes(step.id)
        return (
          <li key={step.id} className={done ? 'mission-step done' : 'mission-step'}>
            <span aria-hidden="true">{done ? '✓' : '○'}</span> {step.fr}
            {done && <span className="visually-hidden"> (atteint)</span>}
          </li>
        )
      })}
    </ul>
  )

  return (
    <main className="screen">
      {phase.name === 'intro' && (
        <section className="card stack">
          <span className="eyebrow">
            Conversation · {setup.stage.city}
          </span>
          <h1>
            Parler avec <span lang="es">{mission.character.name}</span>
          </h1>
          <p className="muted">
            {mission.character.name}, {mission.character.roleFr}. {mission.settingFr}
          </p>
          <p>
            <strong>Ta mission :</strong> {mission.goalFr}
          </p>
          {checklist}
          <p className="muted">
            Réponds à voix haute ou au clavier ({MAX_LEARNER_TURNS} répliques au plus). Si tu bloques, écris en français : on
            te soufflera la tournure.
          </p>
          <button type="button" className="btn btn-primary btn-block" autoFocus disabled={!voice.loaded} onClick={() => void start()}>
            Commencer
          </button>
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            Retour à la carte
          </button>
        </section>
      )}

      {phase.name === 'talk' && (
        <>
          <section className="card stack-tight mission-head">
            <p>
              <strong>Mission :</strong> {mission.goalFr}
            </p>
            {checklist}
          </section>
          <ol className="chat" aria-label="Conversation">
            {transcript.map((line, index) => (
              <li key={index} className={line.speaker === 'npc' ? 'bubble bubble-npc' : 'bubble bubble-me'}>
                <span className="bubble-who">{line.speaker === 'npc' ? mission.character.name : 'Toi'}</span>
                <span lang="es">{line.text}</span>
                {line.speaker === 'npc' && voice.say && (
                  <button type="button" className="btn btn-ghost bubble-replay" onClick={() => voice.say?.(line.text)}>
                    Réécouter
                  </button>
                )}
              </li>
            ))}
            {waiting && (
              <li className="bubble bubble-npc bubble-typing" role="status">
                {mission.character.name} écrit…
              </li>
            )}
          </ol>
          <div ref={endRef} />
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
          <form className="stack chat-input" onSubmit={(e) => void send(e)}>
            <input
              ref={inputRef}
              className="answer-input"
              aria-label="Ta réplique"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              lang="es"
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="sentences"
              spellCheck={false}
              enterKeyHint="send"
            />
            <AccentBar onInsert={insert} />
            <div className="row">
              {voice.listen && (
                <button
                  type="button"
                  className={listening ? 'btn btn-mic btn-listening' : 'btn btn-mic'}
                  aria-pressed={listening}
                  disabled={waiting}
                  onClick={listening ? () => listeningRef.current?.stop() : listen}
                >
                  <MicIcon />
                  {listening ? 'J’écoute…' : 'Parler'}
                </button>
              )}
              {/* Un toucher ne prend pas le focus : le clavier du téléphone reste ouvert. */}
              <button
                type="submit"
                className="btn btn-primary"
                disabled={waiting || value.trim() === ''}
                onMouseDown={(event) => event.preventDefault()}
              >
                Envoyer
              </button>
            </div>
            <button type="button" className="btn btn-ghost" onClick={end}>
              Terminer
            </button>
          </form>
          <p className="visually-hidden" aria-live="polite">
            {announce && <span lang="es">{`${mission.character.name} : ${announce}`}</span>}
          </p>
        </>
      )}

      {phase.name === 'debriefing' && (
        <section className="stack">
          <p className="muted" role="status">
            Bilan en préparation…
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => debriefing.current?.abort()}>
            Passer le bilan
          </button>
        </section>
      )}

      {phase.name === 'result' && (
        <section className="card stack" role="status">
          <span className="eyebrow">Bilan · {mission.character.name}</span>
          <h1>{phase.succeeded ? '¡Misión cumplida!' : 'Mission pas encore réussie'}</h1>
          {checklist}
          {phase.debrief ? (
            <>
              {phase.debrief.used.length > 0 && (
                <div>
                  <h2>Mots bien employés</h2>
                  <p lang="es">{wordsOf(setup.words, phase.debrief.used)}</p>
                </div>
              )}
              {phase.debrief.missed.length > 0 && (
                <div>
                  <h2>À revoir</h2>
                  <p lang="es">{wordsOf(setup.words, phase.debrief.missed)}</p>
                </div>
              )}
              {phase.debrief.corrections.length > 0 && (
                <div className="stack-tight">
                  <h2>Corrections</h2>
                  {phase.debrief.corrections.map((correction, index) => (
                    <div key={index} className="correction">
                      <p>
                        <s lang="es">{correction.learnerEs}</s> → <strong lang="es">{correction.betterEs}</strong>
                      </p>
                      <p className="muted">{correction.whyFr}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="muted">Le bilan détaillé n’a pas pu être préparé : tes révisions ne sont pas modifiées.</p>
          )}
          {phase.saveFailed && <p>Résultat non enregistré.</p>}
          <button type="button" className="btn btn-block" onClick={() => void start()}>
            Recommencer la mission
          </button>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            Retour à la carte
          </button>
        </section>
      )}
    </main>
  )
}

const wordsOf = (words: ConversationWord[], ids: string[]) =>
  ids.map((id) => words.find((w) => w.id === id)?.es ?? id).join(', ')
