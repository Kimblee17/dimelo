import { useEffect, useState } from 'react'
import type { Engine, HomeStats, MissionView } from '../../app/engine'
import type { Journey, StageView } from '../../journey/journey'
import { Icon } from '../components/Icon'
import { ScreenHeader } from '../components/ScreenHeader'
import { SpainMap } from '../map/SpainMap'
import { formatDate, stageStatus } from '../stageStatus'
import { useBackLayer } from '../useNavigation'

interface Props {
  engine: Engine
  onSettings: () => void
  /** Lance la session du jour (elle travaille l'étape en cours). */
  onStart: () => void
  /** Ouvre la scène d'une étape. */
  onScene: (stageId: string) => void
  /** Ouvre la conversation d'une étape (mode IA) ; absent : pas de bouton. */
  onConversation?: (stageId: string) => void
}

const STATE_LABEL: Record<StageView['state'], string> = {
  done: 'Réussie',
  open: 'En cours',
  locked: 'Verrouillée',
  soon: 'Bientôt',
}

/** Écran Voyage (spec redesign § 5.4) : la carte de l'Espagne, l'étape en cours, la progression. */
export function JourneyScreen({ engine, onSettings, onStart, onScene, onConversation }: Props) {
  const [journey, setJourney] = useState<Journey | null>(null)
  const [stats, setStats] = useState<HomeStats | null>(null)
  const [failed, setFailed] = useState(false)
  /** Missions de conversation, seulement si une clé est enregistrée. */
  const [missions, setMissions] = useState<Map<string, MissionView>>(new Map())
  /** Étape dont la fiche est ouverte. */
  const [selected, setSelected] = useState<string | null>(null)
  const sheet = useBackLayer(() => setSelected(null))

  useEffect(() => {
    let active = true
    Promise.all([engine.journey(), engine.homeStats(new Date())]).then(
      ([j, s]) => {
        if (!active) return
        setJourney(j)
        setStats(s)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [engine])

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

  const openSheet = (stageId: string) => {
    if (selected === null) sheet.open()
    setSelected(stageId)
  }

  const journeyDone = journey !== null && journey.stages.every((view) => view.state === 'done')
  const current = journey?.current
  const launch = () => {
    if (!current) return
    if (current.sceneAvailable) onScene(current.stage.id)
    else onStart()
  }
  const launchLabel = current?.sceneAvailable ? 'Jouer la scène' : 'Lancer la session'
  const currentMission = current && onConversation ? missions.get(current.stage.id) : undefined
  const selectedView = journey?.stages.find((view) => view.stage.id === selected)

  return (
    <main className="screen journey">
      <ScreenHeader title="Voyage" onSettings={onSettings} />

      {failed && (
        <p className="notice notice-error" role="alert">
          Impossible de lire ta progression.
        </p>
      )}
      {!journey && !failed && <p className="muted">Chargement du voyage…</p>}

      {journey && current && (
        <>
          <SpainMap
            cities={journey.stages.map((view) => ({
              id: view.stage.id,
              order: view.stage.order,
              city: view.stage.city,
              done: view.state === 'done',
            }))}
            currentId={journeyDone ? null : current.stage.id}
            lensLabel={`${launchLabel} — étape ${current.stage.order}, ${current.stage.city}`}
            onLens={launch}
            onCity={openSheet}
          />

          <section className="card current-stage" aria-labelledby="etape-voyage">
            {journeyDone ? (
              <h2 id="etape-voyage">Voyage terminé, ¡enhorabuena !</h2>
            ) : (
              <>
                <span className="eyebrow">
                  Étape {current.stage.order} · {current.stage.city}
                </span>
                <h2 id="etape-voyage" lang="es">
                  {current.stage.title}
                </h2>
                <p className="muted">{stageStatus(current)}</p>
                {/* Une seule surface rouge pleine par écran : la loupe. Ce bouton la double, en secondaire. */}
                <button type="button" className="btn btn-block" onClick={launch}>
                  {launchLabel}
                </button>
              </>
            )}
            {currentMission?.available && onConversation && (
              <>
                {currentMission.doneAt && <p className="muted">Mission réussie le {formatDate(currentMission.doneAt)}.</p>}
                <button type="button" className="btn btn-block" onClick={() => onConversation(current.stage.id)}>
                  Parler avec {currentMission.mission.character.name}
                </button>
              </>
            )}
          </section>

          {/* La carte est un dessin : la liste des étapes la double pour les lecteurs d'écran. */}
          <ol className="visually-hidden" aria-label="Étapes du voyage">
            {journey.stages.map((view) => (
              <li key={view.stage.id} aria-current={view === current ? 'step' : undefined}>
                <button type="button" onClick={() => openSheet(view.stage.id)}>
                  {view.stage.order}. {view.stage.city} — {view.stage.title} ({STATE_LABEL[view.state]})
                </button>
              </li>
            ))}
          </ol>
        </>
      )}

      {stats && <Progress stats={stats} />}

      {selectedView && (
        <StageSheet
          view={selectedView}
          mission={onConversation ? missions.get(selectedView.stage.id) : undefined}
          onClose={sheet.close}
          onScene={onScene}
          onConversation={onConversation}
        />
      )}
    </main>
  )
}

/** Chiffres et jauges de niveau, sous la carte. */
function Progress({ stats }: { stats: HomeStats }) {
  return (
    <section className="progress-section stack" aria-labelledby="progres">
      <h2 id="progres">Progrès</h2>
      <div className="stats" aria-label="Statistiques">
        <div className="stat">
          <strong>{stats.due}</strong>
          <span>à réviser</span>
        </div>
        <div className="stat">
          <strong>{stats.introduced}</strong>
          <span>mots vus</span>
        </div>
        <div className="stat">
          <strong>{stats.mastered}</strong>
          <span>maîtrisés</span>
        </div>
      </div>
      <div className="levels" aria-label="Niveau">
        {(stats.season2Open ? (['A1', 'A2', 'B1'] as const) : (['A1', 'A2'] as const)).map((level) => {
          const percent = Math.round(stats.levels[level].ratio * 100)
          return (
            <div className="level" key={level}>
              <span className="level-name">
                {level} : {percent} %
              </span>
              <div className="level-bar" role="progressbar" aria-label={`Niveau ${level} maîtrisé`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                <div style={{ width: `${percent}%` }} />
              </div>
              {stats.levels[level].reached && <span className="level-reached">atteint</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

interface SheetProps {
  view: StageView
  mission: MissionView | undefined
  onClose: () => void
  onScene: (stageId: string) => void
  onConversation?: (stageId: string) => void
}

/** Fiche d'une étape, en panneau du bas : le retour la ferme. */
function StageSheet({ view, mission, onClose, onScene, onConversation }: SheetProps) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="sheet stack"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fiche-etape"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-head">
          <span className="eyebrow">
            Étape {view.stage.order} · {STATE_LABEL[view.state]}
          </span>
          <button type="button" className="icon-btn" aria-label="Fermer" autoFocus onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <h2 id="fiche-etape">
          {view.stage.city} — <span lang="es">{view.stage.title}</span>
        </h2>
        <p className="muted">{view.stage.theme}</p>
        <p>Grammaire : {view.stage.grammar}</p>
        <p>{stageStatus(view)}</p>
        {view.state === 'done' && (
          <button type="button" className="btn btn-block" onClick={() => onScene(view.stage.id)}>
            Rejouer la scène
          </button>
        )}
        {view.sceneAvailable && (
          <button type="button" className="btn btn-block" onClick={() => onScene(view.stage.id)}>
            Jouer la scène
          </button>
        )}
        {mission?.available && onConversation && (
          <>
            {mission.doneAt && <p className="muted">Mission réussie le {formatDate(mission.doneAt)}.</p>}
            <button type="button" className="btn btn-block" onClick={() => onConversation(view.stage.id)}>
              Parler avec {mission.mission.character.name}
            </button>
          </>
        )}
      </section>
    </div>
  )
}
