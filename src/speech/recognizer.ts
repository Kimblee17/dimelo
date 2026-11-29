/** Raisons d'échec de la reconnaissance vocale, traduites en message par l'interface. */
export type SpeechFailure = 'denied' | 'no-mic' | 'network' | 'silence' | 'unavailable' | 'aborted'

export class SpeechError extends Error {
  constructor(readonly reason: SpeechFailure) {
    super(`Reconnaissance vocale : ${reason}`)
    this.name = 'SpeechError'
  }
}

/** Une écoute en cours. */
export interface Listening {
  /** Transcriptions proposées (jusqu'à 3, la plus probable en premier), ou un `SpeechError`. */
  result: Promise<string[]>
  /** « J'ai fini » : arrête d'écouter et garde ce qui a été entendu. */
  stop(): void
  /** Abandonne l'écoute (changement d'écran) : `result` échoue avec `aborted`. */
  cancel(): void
}

export interface Recognizer {
  readonly supported: boolean
  listen(): Listening
}

/** Délai sans parole après le début de la capture avant de basculer sur le clavier (spec § 12). */
export const SILENCE_MS = 8_000
/** Nombre de transcriptions demandées (spec § 4.1). */
export const ALTERNATIVES = 3

interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  onaudiostart: (() => void) | null
  onspeechstart: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type RecognitionConstructor = new () => RecognitionLike

/** Ce que la reconnaissance attend de `window` (injectable pour les tests). */
export interface RecognitionHost {
  SpeechRecognition?: RecognitionConstructor
  webkitSpeechRecognition?: RecognitionConstructor
}

const ERRORS: Record<string, SpeechFailure> = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'audio-capture': 'no-mic',
  network: 'network',
  'no-speech': 'silence',
  aborted: 'aborted',
}

export function createRecognizer(host: RecognitionHost): Recognizer {
  const Recognition = host.SpeechRecognition ?? host.webkitSpeechRecognition
  if (!Recognition) {
    return {
      supported: false,
      listen: () => {
        throw new SpeechError('unavailable')
      },
    }
  }
  return {
    supported: true,
    listen() {
      const recognition = new Recognition()
      recognition.lang = 'es-ES'
      recognition.continuous = false
      recognition.interimResults = false
      recognition.maxAlternatives = ALTERNATIVES
      let cancelled = false
      const result = new Promise<string[]>((resolve, reject) => {
        let settled = false
        let timer: ReturnType<typeof setTimeout> | undefined
        const settle = (finish: () => void) => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          finish()
        }
        const fail = (reason: SpeechFailure) => settle(() => reject(new SpeechError(cancelled ? 'aborted' : reason)))
        recognition.onresult = (event) => {
          const first = event.results[0]
          const alternatives = first ? Array.from({ length: first.length }, (_, i) => first[i].transcript) : []
          settle(() => resolve(alternatives))
        }
        recognition.onerror = (event) => fail(ERRORS[event.error] ?? 'unavailable')
        recognition.onend = () => fail('silence')
        // Le délai ne compte que le silence : il part quand le micro capte (autorisation accordée)
        // et s'arrête dès que l'utilisateur parle (la reconnaissance s'arrête seule en fin de phrase).
        recognition.onaudiostart = () => {
          if (settled) return
          clearTimeout(timer)
          timer = setTimeout(() => {
            fail('silence')
            recognition.abort()
          }, SILENCE_MS)
        }
        recognition.onspeechstart = () => clearTimeout(timer)
        try {
          recognition.start()
        } catch {
          fail('unavailable')
        }
      })
      return {
        result,
        stop: () => recognition.stop(),
        cancel: () => {
          cancelled = true
          recognition.abort()
        },
      }
    },
  }
}
