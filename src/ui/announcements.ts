/**
 * Annonce de l'écran Aujourd'hui (spec redesign § 5.1) : une seule à la fois, la plus importante.
 * Pur : sans React ni navigateur.
 */

export type AnnouncementKind = 'storage' | 'read-failed' | 'update' | 'placement' | 'season2' | 'backup'

/** Ordre de priorité, de la plus importante à la moins importante. */
export const ANNOUNCEMENT_ORDER: readonly AnnouncementKind[] = ['storage', 'read-failed', 'update', 'placement', 'season2', 'backup']

/** Annonces qu'une croix peut masquer ; les autres restent jusqu'à ce que leur cause disparaisse. */
export const DISMISSIBLE: ReadonlySet<AnnouncementKind> = new Set(['update', 'season2', 'backup'])

export interface AnnouncementInput {
  /** Le stockage est disponible (sinon la progression est perdue à la fermeture). */
  persistent: boolean
  /** La lecture de la progression a échoué. */
  failed: boolean
  updateAvailable: boolean
  placementOffered: boolean
  season2Announce: boolean
  backupDue: boolean
}

/** Annonce à montrer, hors annonces masquées ; `null` s'il n'y en a pas. */
export function pickAnnouncement(input: AnnouncementInput, dismissed: ReadonlySet<AnnouncementKind>): AnnouncementKind | null {
  const active: Record<AnnouncementKind, boolean> = {
    storage: !input.persistent,
    'read-failed': input.failed,
    update: input.updateAvailable,
    placement: input.placementOffered,
    season2: input.season2Announce,
    backup: input.backupDue,
  }
  return ANNOUNCEMENT_ORDER.find((kind) => active[kind] && !dismissed.has(kind)) ?? null
}
