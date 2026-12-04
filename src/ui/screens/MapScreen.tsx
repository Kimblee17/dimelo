import { useEffect, useRef, useState, type Ref } from 'react'
import type { Engine, MissionView } from '../../app/engine'
import type { Journey, StageView } from '../../journey/journey'

interface Props {
  engine: Engine
  onBack: () => void
  /** Ouvre la scène d'une étape. */
  onScene: (stageId: string) => void
  /** Ouvre la conversation d'une étape (mode IA) ; absent : pas de bouton. */
  onConversation?: (stageId: string) => void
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

/** Sections de la carte, une par saison (saison 2 § 3). */
const SEASONS = [
  { season: 1, title: 'Saison 1 : le voyage' },
  { season: 2, title: 'Saison 2 : la nouvelle vie' },
] as const

const STATE_LABEL: Record<StageView['state'], string> = {
  done: 'Réussie',
  open: 'En cours',
  locked: 'Verrouillée',
  soon: 'Bientôt',
}

export function MapScreen({ engine, onBack, onScene, onConversation }: Props) {
  const [journey, setJourney] = useState<Journey | null>(null)
  const [failed, setFailed] = useState(false)
  /** Missions de conversation, seulement si une clé est enregistrée. */
  const [missions, setMissions] = useState<Map<string, MissionView>>(new Map())

  useEffect(() => {
    if (!onConversation) return
    let active = true
    Promise.all([engine.apiKey(), engine.missions()]).then(
      ([apiKey, views]) => {
        if (active && apiKey) setMissions(new Map(views.map((view) => [view.stage.id, view])))
      },
      () => {}, // Sans missions lisibles, la carte reste utilisable.
    )
    return () => {
      active = false
    }
  }, [engine, onConversation])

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

  // Vingt étapes : la carte s'ouvre sur l'étape en cours plutôt qu'en haut de la saison 1.
  const currentRef = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (journey && journey.current.stage.order > 1) currentRef.current?.scrollIntoView?.({ block: 'center' })
  }, [journey])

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

      {journey &&
        SEASONS.map(({ season, title }) => {
          const views = journey.stages.filter((view) => view.stage.season === season)
          if (views.length === 0) return null
          // Dernière étape de la saison précédente : la saison se déplie quand elle est réussie.
          const previous = journey.stages.filter((view) => view.stage.season < season).at(-1)
          return (
            <section key={season} className="map-season" aria-labelledby={`saison-${season}`}>
              <h2 id={`saison-${season}`}>{title}</h2>
              {!previous || previous.state === 'done' ? (
                <ol className="map">
                  {views.map((view) => (
                    <StageCard
                      key={view.stage.id}
                      view={view}
                      ref={view === journey.current ? currentRef : undefined}
                      current={view === journey.current}
                      mission={onConversation ? missions.get(view.stage.id) : undefined}
                      onScene={onScene}
                      onConversation={onConversation}
                    />
                  ))}
                </ol>
              ) : (
                <p className="muted">S’ouvre quand tu as réussi {previous.stage.city}.</p>
              )}
            </section>
          )
        })}
    </main>
  )
}

interface StageCardProps {
  view: StageView
  /** Posé sur l'étape en cours, pour y faire défiler la carte. */
  ref?: Ref<HTMLLIElement>
  current: boolean
  mission: MissionView | undefined
  onScene: (stageId: string) => void
  onConversation?: (stageId: string) => void
}

/** Une étape de la carte : état, thème, grammaire, progression, scène et conversation. */
function StageCard({ view, current, mission, onScene, onConversation, ref }: StageCardProps) {
  return (
    <li ref={ref} className={`map-stage map-${view.state}`} aria-current={current ? 'step' : undefined}>
      <span className="map-number" aria-hidden="true">
        {view.stage.order}
      </span>
      <div className="stack-tight">
        <span className="eyebrow">{STATE_LABEL[view.state]}</span>
        <h3>
          {view.stage.city} — <span lang="es">{view.stage.title}</span>
        </h3>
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
        {mission?.available && onConversation && (
          <>
            {mission.doneAt && <p className="muted">Mission réussie le {formatDate(mission.doneAt)}.</p>}
            <button type="button" className="btn" onClick={() => onConversation(view.stage.id)}>
              Parler avec {mission.mission.character.name}
            </button>
          </>
        )}
      </div>
    </li>
  )
}
