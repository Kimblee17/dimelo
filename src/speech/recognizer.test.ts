import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRecognizer, SILENCE_MS, SpeechError, type RecognitionHost } from './recognizer'

/** Fausse reconnaissance : le test déclenche lui-même les événements. */
class FakeRecognition {
  static last: FakeRecognition
  lang = ''
  continuous = true
  interimResults = true
  maxAlternatives = 1
  onresult: ((event: { results: { transcript: string }[][] }) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn(() => this.onend?.())
  abort = vi.fn(() => {
    this.onerror?.({ error: 'aborted' })
    this.onend?.()
  })
  constructor() {
    FakeRecognition.last = this
  }
  hear(...transcripts: string[]) {
    this.onresult?.({ results: [transcripts.map((transcript) => ({ transcript }))] })
    this.onend?.()
  }
  fail(error: string) {
    this.onerror?.({ error })
    this.onend?.()
  }
}

const host = { webkitSpeechRecognition: FakeRecognition } as unknown as RecognitionHost
const reasonOf = (promise: Promise<unknown>) => promise.then(() => null, (error: SpeechError) => error.reason)

describe('createRecognizer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sans API de reconnaissance : non prise en charge', () => {
    const recognizer = createRecognizer({})
    expect(recognizer.supported).toBe(false)
    expect(() => recognizer.listen()).toThrow(SpeechError)
  })

  it('écoute en espagnol d’Espagne, une phrase, 3 transcriptions', async () => {
    const listening = createRecognizer(host).listen()
    const recognition = FakeRecognition.last
    expect(recognition).toMatchObject({ lang: 'es-ES', continuous: false, interimResults: false, maxAlternatives: 3 })
    expect(recognition.start).toHaveBeenCalledOnce()
    recognition.hear('el billete', 'el valle te')
    await expect(listening.result).resolves.toEqual(['el billete', 'el valle te'])
  })

  it.each([
    ['not-allowed', 'denied'],
    ['service-not-allowed', 'denied'],
    ['audio-capture', 'no-mic'],
    ['network', 'network'],
    ['no-speech', 'silence'],
    ['language-not-supported', 'unavailable'],
  ])('erreur %s → %s', async (error, reason) => {
    const listening = createRecognizer(host).listen()
    FakeRecognition.last.fail(error)
    expect(await reasonOf(listening.result)).toBe(reason)
  })

  it('fin sans résultat → silence', async () => {
    const listening = createRecognizer(host).listen()
    FakeRecognition.last.onend?.()
    expect(await reasonOf(listening.result)).toBe('silence')
  })

  it('rien au bout de 8 s → silence, et l’écoute est arrêtée', async () => {
    const listening = createRecognizer(host).listen()
    const reason = reasonOf(listening.result)
    vi.advanceTimersByTime(SILENCE_MS)
    expect(await reason).toBe('silence')
    expect(FakeRecognition.last.abort).toHaveBeenCalled()
  })

  it('stop() demande le résultat ; cancel() abandonne avec aborted', async () => {
    const first = createRecognizer(host).listen()
    first.stop()
    expect(FakeRecognition.last.stop).toHaveBeenCalledOnce()
    expect(await reasonOf(first.result)).toBe('silence')

    const second = createRecognizer(host).listen()
    second.cancel()
    expect(await reasonOf(second.result)).toBe('aborted')
  })

  it('start() qui lève une exception → unavailable', async () => {
    class Broken extends FakeRecognition {
      start = vi.fn(() => {
        throw new Error('déjà démarrée')
      })
    }
    const listening = createRecognizer({ SpeechRecognition: Broken } as unknown as RecognitionHost).listen()
    expect(await reasonOf(listening.result)).toBe('unavailable')
  })
})
