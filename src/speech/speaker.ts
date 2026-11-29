/** Synthèse vocale es-ES des réponses (spec § 4.1 et § 12). */
export interface Speaker {
  /** Vrai si une voix es-ES est disponible. Attend le chargement des voix, 2 s au plus. */
  ready(): Promise<boolean>
  /** Prononce `text` (sans effet sans voix es-ES) ; interrompt la lecture précédente. */
  speak(text: string, rate: number): void
  cancel(): void
}

/** Attente maximale du chargement des voix (Chrome les charge après coup). */
export const VOICES_WAIT_MS = 2_000

export interface VoiceLike {
  lang: string
  name: string
  localService: boolean
}

interface UtteranceLike {
  lang: string
  rate: number
  voice: VoiceLike | null
}

interface SynthesisLike {
  speaking?: boolean
  pending?: boolean
  getVoices(): VoiceLike[]
  speak(utterance: UtteranceLike): void
  cancel(): void
  addEventListener?(type: 'voiceschanged', listener: () => void): void
  removeEventListener?(type: 'voiceschanged', listener: () => void): void
}

/** Ce que la synthèse attend de `window` (injectable pour les tests). */
export interface SynthesisHost {
  speechSynthesis?: SynthesisLike
  SpeechSynthesisUtterance?: new (text: string) => UtteranceLike
}

/** Voix d'Espagne (es-ES, ou es_ES sur Android), de préférence installée sur l'appareil. */
export function pickSpanishVoice(voices: VoiceLike[]): VoiceLike | null {
  const spain = voices.filter((voice) => voice.lang.replace('_', '-').toLowerCase() === 'es-es')
  return spain.find((voice) => voice.localService) ?? spain[0] ?? null
}

export const SILENT_SPEAKER: Speaker = { ready: async () => false, speak: () => {}, cancel: () => {} }

export function createSpeaker(host: SynthesisHost): Speaker {
  const synth = host.speechSynthesis
  const Utterance = host.SpeechSynthesisUtterance
  if (!synth || !Utterance) return SILENT_SPEAKER

  let voice: VoiceLike | null = null
  let loading: Promise<boolean> | null = null
  const lookUp = () => {
    voice = pickSpanishVoice(synth.getVoices())
    return voice !== null
  }

  const waitForVoices = () =>
    new Promise<boolean>((resolve) => {
      if (lookUp()) return resolve(true)
      const done = (found: boolean) => {
        clearTimeout(timer)
        synth.removeEventListener?.('voiceschanged', onChange)
        resolve(found)
      }
      const onChange = () => {
        if (lookUp()) done(true)
      }
      const timer = setTimeout(() => done(lookUp()), VOICES_WAIT_MS)
      synth.addEventListener?.('voiceschanged', onChange)
    })

  return {
    ready() {
      // Un échec n'est pas mémorisé : les voix peuvent arriver plus tard.
      loading ??= waitForVoices().then((found) => {
        if (!found) loading = null
        return found
      })
      return loading
    },
    speak(text, rate) {
      if (!voice) return
      // Ne coupe que si une lecture est en cours : Chrome perd parfois un énoncé lancé juste après cancel().
      if (synth.speaking || synth.pending) synth.cancel()
      const utterance = new Utterance(text)
      utterance.lang = 'es-ES'
      utterance.voice = voice
      utterance.rate = rate
      synth.speak(utterance)
    },
    cancel: () => synth.cancel(),
  }
}
