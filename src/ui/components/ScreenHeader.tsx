import type { ReactNode } from 'react'
import { Icon } from './Icon'

interface Props {
  title: ReactNode
  /** Ligne sous le titre. */
  subtitle?: ReactNode
  /** Roue crantée en haut à droite (écrans Aujourd'hui et Voyage). */
  onSettings?: () => void
  /** Flèche de retour en haut à gauche (écrans hors onglets). */
  onBack?: () => void
}

/** En-tête d'écran : titre, et roue crantée ou flèche de retour (spec redesign § 4.2). */
export function ScreenHeader({ title, subtitle, onSettings, onBack }: Props) {
  return (
    <header className="screen-header">
      {onBack && (
        <button type="button" className="icon-btn" aria-label="Retour" onClick={onBack}>
          <Icon name="back" />
        </button>
      )}
      <div className="screen-title">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {onSettings && (
        <button type="button" className="icon-btn" aria-label="Réglages" onClick={onSettings}>
          <Icon name="settings" size={24} />
        </button>
      )}
    </header>
  )
}
