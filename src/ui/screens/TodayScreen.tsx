import type { HomeStats } from '../../app/engine'
import { SCENE_THRESHOLD } from '../../journey/journey'
import { DISMISSIBLE, pickAnnouncement, type AnnouncementKind } from '../announcements'
import { Icon } from '../components/Icon'
import { ScreenHeader } from '../components/ScreenHeader'

interface Props {
  stats: HomeStats | null
  /** La lecture de la progression a échoué. */
  failed: boolean
  onRetry: () => void
  onStart: () => void
  onSettings: () => void
  /** Onglet Voyage (carte de l'Espagne). */
  onJourney: () => void
  /** Scène de l'étape en cours, quand elle est disponible. */
  onScene: () => void
  /** Test de positionnement, proposé au premier lancement. */
  onPlacement: () => void
  /** Test refusé : on commence à Madrid. */
  onSkipPlacement: () => void
  updateAvailable: boolean
  onUpdate: () => void
  /** Faux si la progression n'est gardée qu'en mémoire (IndexedDB indisponible). */
  persistent: boolean
  /** Annonces masquées d'une croix ; l'app les garde jusqu'à sa fermeture, d'un écran à l'autre. */
  dismissed: ReadonlySet<AnnouncementKind>
  onDismiss: (kind: AnnouncementKind) => void
}

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const WEEK_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`

/** Écran Aujourd'hui (spec redesign § 5.1) : la série, une annonce au plus, l'étape, la session du jour en bas. */
export function TodayScreen({
  stats,
  failed,
  onRetry,
  onStart,
  onSettings,
  onJourney,
  onScene,
  onPlacement,
  onSkipPlacement,
  updateAvailable,
  onUpdate,
  persistent,
  dismissed,
  onDismiss,
}: Props) {
  const announcement = pickAnnouncement(
    {
      persistent,
      failed,
      updateAvailable,
      placementOffered: stats?.placementOffered ?? false,
      season2Announce: stats?.season2Announce ?? false,
      backupDue: stats?.backupDue ?? false,
    },
    dismissed,
  )

  return (
    <main className="screen today">
      <ScreenHeader title="¡Hola!" onSettings={onSettings} />

      <section className="streak-row" aria-label="Série">
        <Icon name="flame" size={26} className="streak-flame" />
        <strong>{stats === null ? '…' : stats.streak > 0 ? days(stats.streak) : 'Commence ta série aujourd’hui'}</strong>
        {stats && (
          <ol className="week" aria-label="Cette semaine">
            {WEEK.map((letter, i) => (
              <li key={i} className={stats.week[i] ? 'week-day week-on' : 'week-day'} aria-label={`${WEEK_NAMES[i]} : ${stats.week[i] ? 'fait' : 'pas fait'}`}>
                {letter}
              </li>
            ))}
          </ol>
        )}
      </section>

      {announcement && (
        <Announcement
          kind={announcement}
          onDismiss={DISMISSIBLE.has(announcement) ? () => onDismiss(announcement) : undefined}
          onRetry={onRetry}
          onUpdate={onUpdate}
          onBackup={onSettings}
          onPlacement={onPlacement}
          onSkipPlacement={onSkipPlacement}
          onJourney={onJourney}
        />
      )}

      <StageCard stats={stats} onJourney={onJourney} onScene={onScene} />

      <div className="today-spacer" />

      <section className="card session-card" aria-labelledby="session-du-jour">
        <div className="session-card-head">
          <h2 id="session-du-jour">Session du jour</h2>
          <p className="muted">
            {stats === null
              ? 'Chargement de ta progression…'
              : `≈ ${stats.targetMin} min · ${stats.due > 0 ? `${stats.due} à réviser` : 'rien à réviser, place aux nouveautés'}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-block" onClick={onStart} disabled={stats === null}>
          {stats?.resumable ? 'Reprendre la session' : 'Commencer la session'}
        </button>
      </section>
    </main>
  )
}

function StageCard({ stats, onJourney, onScene }: { stats: HomeStats | null; onJourney: () => void; onScene: () => void }) {
  const current = stats?.stage
  if (!current) {
    return (
      <section className="stage-card">
        <p>Chargement de ton voyage…</p>
      </section>
    )
  }
  const percent = Math.round(current.ratio * 100)
  return (
    <section className="stage-card" aria-labelledby="etape-en-cours">
      <button type="button" className="stage-link" onClick={onJourney} aria-label={`Voir le voyage — étape ${current.stage.order}, ${current.stage.city}`}>
        <span className="stage-eyebrow">
          Étape {current.stage.order} · {current.stage.city}
        </span>
        <span id="etape-en-cours" className="stage-title" lang="es">
          {current.stage.title}
        </span>
      </button>
      {current.state === 'open' && (
        <div
          className="stage-bar"
          role="progressbar"
          aria-label="Mots bien installés"
          aria-valuemin={0}
          aria-valuemax={current.itemCount}
          aria-valuenow={current.readyCount}
        >
          <div style={{ width: `${percent}%` }} />
          <span className="stage-mark" style={{ left: `${SCENE_THRESHOLD * 100}%` }} aria-hidden="true" />
        </div>
      )}
      <p className="stage-status">
        {current.state === 'done'
          ? stats.journeyDone
            ? 'Voyage terminé, ¡enhorabuena ! Tes révisions continuent chaque jour.'
            : 'Étape réussie. La suite du voyage arrive bientôt.'
          : current.sceneAvailable
            ? 'La scène est prête.'
            : `${current.readyCount} / ${current.itemCount} mots · scène à 70 %`}
      </p>
      {current.sceneAvailable && (
        <button type="button" className="btn btn-stage" onClick={onScene}>
          Jouer la scène
        </button>
      )}
    </section>
  )
}

interface AnnouncementProps {
  kind: AnnouncementKind
  onDismiss?: () => void
  onRetry: () => void
  onUpdate: () => void
  onBackup: () => void
  onPlacement: () => void
  onSkipPlacement: () => void
  onJourney: () => void
}

/** L'annonce du moment, avec son action et, si elle se masque, une croix. */
function Announcement({ kind, onDismiss, onRetry, onUpdate, onBackup, onPlacement, onSkipPlacement, onJourney }: AnnouncementProps) {
  const close = onDismiss && (
    <button type="button" className="icon-btn announce-close" aria-label="Masquer" onClick={onDismiss}>
      <Icon name="close" size={20} />
    </button>
  )
  switch (kind) {
    case 'storage':
      return (
        <div className="announce announce-warn" role="alert">
          <p>Stockage indisponible sur ce navigateur : ta progression ne sera pas conservée à la fermeture.</p>
        </div>
      )
    case 'read-failed':
      return (
        <div className="announce announce-warn" role="alert">
          <p>Impossible de lire ta progression.</p>
          <button type="button" className="btn" onClick={onRetry}>
            Réessayer
          </button>
        </div>
      )
    case 'update':
      return (
        <div className="announce" role="status">
          <p>Une nouvelle version est disponible.</p>
          <button type="button" className="btn" onClick={onUpdate}>
            Mettre à jour
          </button>
          {close}
        </div>
      )
    case 'backup':
      return (
        <div className="announce" role="status">
          <p>Pense à sauvegarder ta progression.</p>
          <button type="button" className="btn" onClick={onBackup}>
            Sauvegarder
          </button>
          {close}
        </div>
      )
    case 'season2':
      return (
        <section className="announce" aria-labelledby="saison-2">
          {/* Une ligne d'action, comme la sauvegarde : la carte de session reste visible sur 360 × 640. */}
          <h2 id="saison-2" className="announce-title">
            Saison 2 : la nouvelle vie
          </h2>
          {/* Action secondaire : la seule surface rouge pleine de l'écran reste le bouton de session. */}
          <button type="button" className="btn" onClick={onJourney}>
            Voir le voyage
          </button>
          {close}
        </section>
      )
    case 'placement':
      return (
        <section className="announce announce-stack" aria-labelledby="placement-offer">
          <h2 id="placement-offer">Déjà un peu d’espagnol ?</h2>
          <p>Un test de 5 minutes ouvre les étapes que tu maîtrises déjà.</p>
          {/* Une seule surface rouge par écran : le bouton de session. */}
          <div className="row">
            <button type="button" className="btn" onClick={onPlacement}>
              Faire le test
            </button>
            <button type="button" className="btn btn-ghost" aria-label="Non merci, je commence à Madrid" onClick={onSkipPlacement}>
              Non merci
            </button>
          </div>
        </section>
      )
  }
}
