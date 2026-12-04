import { describe, expect, it, vi } from 'vitest'
import { buzz } from './haptics'

describe('buzz', () => {
  it('une impulsion si c’est juste, deux sinon', () => {
    const vibrate = vi.fn(() => true)
    buzz(4, { vibrate })
    buzz(3, { vibrate })
    buzz(2, { vibrate })
    buzz(1, { vibrate })
    expect(vibrate.mock.calls).toEqual([[15], [15], [[30, 60, 30]], [[30, 60, 30]]])
  })

  it('sans vibration disponible, rien ne se passe', () => {
    expect(() => buzz(4, {} as Pick<Navigator, 'vibrate'>)).not.toThrow()
    expect(() => buzz(4, undefined)).not.toThrow()
  })
})
