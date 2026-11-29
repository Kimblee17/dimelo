import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSpeaker, pickSpanishVoice, VOICES_WAIT_MS, type SynthesisHost, type VoiceLike } from './speaker'

const voice = (lang: string, name: string, localService = true): VoiceLike => ({ lang, name, localService })
const mexico = voice('es-MX', 'Paulina')
const madridRemote = voice('es-ES', 'Google español', false)
const madridLocal = voice('es_ES', 'Mónica')

class FakeUtterance {
  lang = ''
  rate = 1
  voice: VoiceLike | null = null
  constructor(readonly text: string) {}
}

function fakeSynthesis(initial: VoiceLike[]) {
  let voices = initial
  const listeners = new Set<() => void>()
  const synth = {
    speaking: false,
    getVoices: () => voices,
    speak: vi.fn(),
    cancel: vi.fn(),
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    /** Simule l'arrivée tardive des voix (événement voiceschanged). */
    load(next: VoiceLike[]) {
      voices = next
      listeners.forEach((listener) => listener())
    },
  }
  const host = { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance } as unknown as SynthesisHost
  return { synth, host }
}

describe('pickSpanishVoice', () => {
  it('ne retient qu’une voix d’Espagne, de préférence locale', () => {
    expect(pickSpanishVoice([mexico, madridRemote, madridLocal])).toBe(madridLocal)
    expect(pickSpanishVoice([mexico, madridRemote])).toBe(madridRemote)
    expect(pickSpanishVoice([mexico])).toBeNull()
  })
})

describe('createSpeaker', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sans synthèse vocale : jamais prêt, speak sans effet', async () => {
    const speaker = createSpeaker({})
    await expect(speaker.ready()).resolves.toBe(false)
    expect(() => speaker.speak('hola', 1)).not.toThrow()
  })

  it('prononce en es-ES avec la voix choisie et la vitesse demandée, en ne coupant que la lecture en cours', async () => {
    const { synth, host } = fakeSynthesis([mexico, madridLocal])
    const speaker = createSpeaker(host)
    await expect(speaker.ready()).resolves.toBe(true)
    speaker.speak('el billete', 0.9)
    // Rien en cours : pas de coupure (Chrome perd parfois un énoncé lancé juste après cancel()).
    expect(synth.cancel).not.toHaveBeenCalled()
    expect(synth.speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'el billete', lang: 'es-ES', rate: 0.9, voice: madridLocal }))
    synth.speaking = true
    speaker.speak('la maleta', 0.9)
    expect(synth.cancel).toHaveBeenCalledOnce()
    expect(synth.speak).toHaveBeenLastCalledWith(expect.objectContaining({ text: 'la maleta' }))
  })

  it('attend les voix chargées après coup', async () => {
    const { synth, host } = fakeSynthesis([])
    const ready = createSpeaker(host).ready()
    synth.load([madridRemote])
    await expect(ready).resolves.toBe(true)
  })

  it('sans voix d’Espagne au bout de 2 s : pas prêt, rien n’est prononcé, nouvel essai possible', async () => {
    const { synth, host } = fakeSynthesis([mexico])
    const speaker = createSpeaker(host)
    const ready = speaker.ready()
    vi.advanceTimersByTime(VOICES_WAIT_MS)
    await expect(ready).resolves.toBe(false)
    speaker.speak('hola', 1)
    expect(synth.speak).not.toHaveBeenCalled()

    synth.load([mexico, madridLocal])
    await expect(speaker.ready()).resolves.toBe(true)
  })
})
