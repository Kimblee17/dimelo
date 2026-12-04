import type { RatingValue } from '../shared/types'

/**
 * Vibration courte à la correction (spec redesign § 5.2) : une impulsion si c'est juste, deux sinon.
 * Sans effet si le navigateur ne vibre pas (ordinateur, iPhone).
 */
export function buzz(rating: RatingValue, nav: Pick<Navigator, 'vibrate'> | undefined = globalThis.navigator) {
  if (typeof nav?.vibrate !== 'function') return
  nav.vibrate(rating >= 3 ? 15 : [30, 60, 30])
}
