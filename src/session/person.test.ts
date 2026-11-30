import { describe, expect, it } from 'vitest'
import { pickPerson, updatePersonErrors } from './person'

/** Tirage fixe : `value` dans [0, 1[. */
const fixed = (value: number) => () => value

describe('pickPerson', () => {
  it('sans erreur, les 6 personnes sont équiprobables', () => {
    expect(pickPerson(undefined, fixed(0))).toBe(0)
    expect(pickPerson(undefined, fixed(0.5))).toBe(3)
    expect(pickPerson([0, 0, 0, 0, 0, 0], fixed(0.99))).toBe(5)
  })

  it('favorise les personnes ratées : poids 1 + 2 × erreurs', () => {
    // Poids [1, 1, 7, 1, 1, 1] sur 12 : la personne 2 couvre [2/12, 9/12[.
    const errors = [0, 0, 3, 0, 0, 0]
    expect(pickPerson(errors, fixed(2 / 12))).toBe(2)
    expect(pickPerson(errors, fixed(8.9 / 12))).toBe(2)
    expect(pickPerson(errors, fixed(9 / 12))).toBe(3)
  })
})

describe('updatePersonErrors', () => {
  it('+1 sur un échec, −1 sur une réussite, jamais sous 0', () => {
    expect(updatePersonErrors(undefined, 2, true)).toEqual([0, 0, 1, 0, 0, 0])
    expect(updatePersonErrors([0, 0, 1, 0, 0, 0], 2, false)).toEqual([0, 0, 0, 0, 0, 0])
    expect(updatePersonErrors([0, 0, 0, 0, 0, 0], 4, false)).toEqual([0, 0, 0, 0, 0, 0])
  })
})
