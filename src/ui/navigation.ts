/**
 * Écrans de l'app et écran où revenir (spec redesign § 4.3) : pur, sans React ni navigateur.
 * Le bouton retour d'Android remonte d'un écran ; depuis Aujourd'hui, il ferme l'app.
 */
import type { SessionSummary } from '../app/engine'

/** Écrans à onglet : la barre d'onglets n'apparaît que sur eux. */
export type TabName = 'home' | 'journey' | 'carnet'

export type Screen =
  | { name: 'home' }
  | { name: 'journey' }
  | { name: 'carnet' }
  | { name: 'session' }
  | { name: 'done'; summary: SessionSummary }
  /** `from` : écran d'où l'on vient, où revenir. */
  | { name: 'settings'; from: Screen }
  | { name: 'placement'; from: Screen }
  | { name: 'scene'; stageId: string; from: Screen }
  | { name: 'conversation'; stageId: string }

export const HOME: Screen = { name: 'home' }

export function isTab(screen: Screen): screen is { name: TabName } {
  return screen.name === 'home' || screen.name === 'journey' || screen.name === 'carnet'
}

/** Écran où mène le retour ; `null` depuis Aujourd'hui (le retour ferme alors l'app). */
export function parentOf(screen: Screen): Screen | null {
  switch (screen.name) {
    case 'home':
      return null
    case 'settings':
    case 'placement':
    case 'scene':
      return screen.from
    case 'conversation':
      return { name: 'journey' }
    default:
      return HOME
  }
}
