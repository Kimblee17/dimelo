import { createRecognizer, type RecognitionHost, type Recognizer } from './recognizer'
import { createSpeaker, SILENT_SPEAKER, type Speaker, type SynthesisHost } from './speaker'

export type { Listening, Recognizer, SpeechFailure } from './recognizer'
export { SpeechError } from './recognizer'
export type { Speaker } from './speaker'

/** Reconnaissance et synthèse vocales, fournies à l'interface. */
export interface Speech {
  recognizer: Recognizer
  speaker: Speaker
}

/** Aucune fonction vocale : utilisé par défaut (tests, navigateurs sans Web Speech API). */
export const NO_SPEECH: Speech = { recognizer: createRecognizer({}), speaker: SILENT_SPEAKER }

type SpeechHost = RecognitionHost & SynthesisHost

export function createSpeech(host: SpeechHost = window as unknown as SpeechHost): Speech {
  return { recognizer: createRecognizer(host), speaker: createSpeaker(host) }
}
