import { useEffect, useState } from 'react'
import type { Engine } from '../../app/engine'
import type { Journey, StageView } from '../../journey/journey'

interface Props {
  engine: Engine
  onBack: () => void
  /** Ouvre la scène d'une étape. */
  onScene: (stageId: string) => void
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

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

const STATE_LABEL: Record<StageView['state'], string> = {
  done: 'Réussie',
  open: 'En cours',
  locked: 'Verrouillée',
  soon: 'Bientôt',
}

export function MapScreen({ engine, onBack, onScene }: Props) {
  const [journey, setJourney] = useState<Journey | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    engine.journey().then(
      (value) => {
        if (active) setJourney(value)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [engine])

  return (
    <main className="screen">
      <header className="home-top">
        <h1>Le voyage</h1>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Retour
        </button>
      </header>

      {failed && (
        <p className="notice notice-error" role="alert">
          Impossible de lire ta progression.
        </p>
      )}
      {!journey && !failed && <p className="muted">Chargement du voyage…</p>}

      {journey && (
        <ol className="map">
          {journey.stages.map((view) => (
            <li key={view.stage.id} className={`map-stage map-${view.state}`} aria-current={view === journey.current ? 'step' : undefined}>
              <span className="map-number" aria-hidden="true">
                {view.stage.order}
              </span>
              <div className="stack-tight">
                <span className="eyebrow">{STATE_LABEL[view.state]}</span>
                <h2>
                  {view.stage.city} — <span lang="es">{view.stage.title}</span>
                </h2>
                <p className="muted">{view.stage.theme}</p>
                <p className="map-grammar">Grammaire : {view.stage.grammar}</p>
                {view.state === 'open' && (
                  <div
                    className="progress"
                    role="progressbar"
                    aria-label="Mots bien installés"
                    aria-valuemin={0}
                    aria-valuemax={view.itemCount}
                    aria-valuenow={view.readyCount}
                  >
                    <div style={{ width: `${Math.round(view.ratio * 100)}%` }} />
                  </div>
                )}
                <p>{stageStatus(view)}</p>
                {view.sceneAvailable && (
                  <button type="button" className="btn btn-primary" onClick={() => onScene(view.stage.id)}>
                    Jouer la scène
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}
