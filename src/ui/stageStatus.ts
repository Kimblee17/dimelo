import type { StageView } from '../journey/journey'

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

/** Où en est l'étape, en une phrase. */
export function stageStatus(view: StageView): string {
  switch (view.state) {
    case 'done':
      return view.sceneDoneAt ? `Scène réussie le ${formatDate(view.sceneDoneAt)}.` : 'Étape validée.'
    case 'open':
      return view.sceneAvailable
        ? 'Scène disponible : réussis-la pour ouvrir l’étape suivante.'
        : `${view.readyCount} mots sur ${view.itemCount} bien installés. La scène s’ouvre à 70 %.`
    case 'locked':
      return 'Réussis la scène de l’étape précédente pour l’ouvrir.'
    default:
      return 'Bientôt : le contenu de cette étape arrive.'
  }
}
