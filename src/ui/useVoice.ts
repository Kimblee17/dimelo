import { useEffect, useState } from 'react'
import type { Engine } from '../app/engine'
import type { Listening, Speech, SpeechFailure } from '../speech'

/** Échecs qui se reproduiraient à chaque carte ; « rien entendu » n'en fait pas partie. */
const DURABLE_FAILURES = new Set<SpeechFailure>(['denied', 'no-mic', 'unavailable', 'network'])

export interface VoiceTools {
  /** Les réglages sont lus : on sait si la voix est proposée. */
  loaded: boolean
  /** Démarre une écoute ; absent si la réponse à voix haute est désactivée ou impossible. */
  listen?: () => Listening
  /** Prononce un texte espagnol ; absent si l'audio est coupé ou sans voix es-ES. */
  say?: (text: string) => void
  /** La voix a échoué durablement : les cartes suivantes démarrent au clavier. */
  voiceBlocked: boolean
  onVoiceFailure: (reason: SpeechFailure) => void
}

/**
 * Réponse à voix haute et lecture des réponses pour un écran d'exercices (session, scène),
 * d'après les réglages et les capacités du navigateur. Sans réglages lisibles, on reste au
 * clavier et sans audio. La lecture s'arrête en quittant l'écran.
 */
export function useVoice(engine: Engine, speech: Speech): VoiceTools {
  const [loaded, setLoaded] = useState(false)
  const [voice, setVoice] = useState(false)
  /** Vitesse de lecture, ou null si l'audio est coupé ou sans voix es-ES. */
  const [audioRate, setAudioRate] = useState<number | null>(null)
  /** Préférence intacte (spec § 12) : on retente au prochain écran. */
  const [voiceBlocked, setVoiceBlocked] = useState(false)

  useEffect(() => {
    let active = true
    const settings = engine.getSettings().catch(() => null)
    void settings.then((value) => {
      if (!active) return
      setVoice(value?.voice === true && speech.recognizer.supported)
      setLoaded(true)
    })
    void settings
      .then(async (value) => {
        if (value?.audio && (await speech.speaker.ready()) && active) setAudioRate(value.ttsRate)
      })
      .catch(() => {}) // Une erreur d'audio ne doit jamais remonter : on continue sans lecture.
    return () => {
      active = false
    }
  }, [engine, speech])

  // En quittant l'écran, la lecture en cours s'arrête.
  useEffect(() => () => speech.speaker.cancel(), [speech])

  return {
    loaded,
    say: audioRate === null ? undefined : (text) => speech.speaker.speak(text, audioRate),
    // On coupe la lecture avant d'écouter : le micro ne doit pas entendre l'app.
    listen: voice
      ? () => {
          speech.speaker.cancel()
          return speech.recognizer.listen()
        }
      : undefined,
    voiceBlocked,
    onVoiceFailure: (reason) => {
      if (DURABLE_FAILURES.has(reason)) setVoiceBlocked(true)
    },
  }
}
