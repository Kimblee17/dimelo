import { describe, expect, it } from 'vitest'
import { sessionPolicy, type FinishedSession } from './policy'

const session = (overrides: Partial<FinishedSession> = {}): FinishedSession => ({
  success: 0.85,
  reviewSuccess: 0.85,
  reviewCount: 10,
  ...overrides,
})
const times = (n: number, s: FinishedSession = session()) => Array.from({ length: n }, () => s)

describe('sessionPolicy', () => {
  it('débutant sans historique : rampe, 4 nouveautés au plus, indice mis en avant', () => {
    expect(sessionPolicy([])).toEqual({ mode: 'ramp', ramp: true, light: false, newPerSession: 4, nudgeHint: true })
  })

  it('la rampe dure 5 sessions terminées', () => {
    expect(sessionPolicy(times(4)).ramp).toBe(true)
    expect(sessionPolicy(times(5))).toEqual({ mode: 'normal', ramp: false, light: false, newPerSession: 6, nudgeHint: false })
  })

  it('session précédente sous 70 % : session allégée à 2 nouveautés', () => {
    const policy = sessionPolicy([session({ success: 0.6 }), ...times(5)])
    expect(policy).toEqual({ mode: 'light', ramp: false, light: true, newPerSession: 2, nudgeHint: true })
  })

  it('l’allègement prime aussi pendant la rampe', () => {
    const policy = sessionPolicy([session({ success: 0.5 })])
    expect(policy.mode).toBe('light')
    expect(policy.ramp).toBe(true)
    expect(policy.newPerSession).toBe(2)
  })

  it('révisions des 3 dernières sessions sous 80 % : 3 nouveautés', () => {
    expect(sessionPolicy(times(6, session({ reviewSuccess: 0.75 }))).newPerSession).toBe(3)
  })

  it('révisions au-dessus de 90 % : 8 nouveautés', () => {
    expect(sessionPolicy(times(6, session({ reviewSuccess: 0.95 }))).newPerSession).toBe(8)
  })

  it('le taux de révision est pondéré par le nombre de révisions des 3 dernières sessions', () => {
    const history = [
      session({ reviewSuccess: 1, reviewCount: 2 }),
      session({ reviewSuccess: 0.7, reviewCount: 18 }),
      session({ reviewSuccess: 1, reviewCount: 0 }),
      session({ reviewSuccess: 0, reviewCount: 50 }),
      ...times(2),
    ]
    // (1 × 2 + 0,7 × 18) / 20 = 0,73 → 3 nouveautés ; la 4e session est ignorée.
    expect(sessionPolicy(history).newPerSession).toBe(3)
  })

  it('sans aucune révision récente, pas d’ajustement', () => {
    expect(sessionPolicy(times(6, session({ reviewCount: 0, reviewSuccess: 0 }))).newPerSession).toBe(6)
  })

  it('pendant la rampe, l’accélération reste plafonnée à 4', () => {
    expect(sessionPolicy(times(3, session({ reviewSuccess: 1 }))).newPerSession).toBe(4)
  })
})
