import type { HomeStats } from '../../app/engine'
import type { Stage } from '../../content/types'

interface Props {
  stage: Stage
  stats: HomeStats | null
  /** La lecture de la progression a échoué. */
  failed: boolean
  onRetry: () => void
  onStart: () => void
  onSettings: () => void
  /** Carte du voyage. */
  onMap: () => void
  /** Scène de l'étape en cours, quand elle est disponible. */
  onScene: () => void
  updateAvailable: boolean
  onUpdate: () => void
  /** Faux si la progression n'est gardée qu'en mémoire (IndexedDB indisponible). */
  persistent: boolean
}

const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`

export function Home({ stage, stats, failed, onRetry, onStart, onSettings, onMap, onScene, updateAvailable, onUpdate, persistent }: Props) {
  // L'étape en cours vient de la progression ; en attendant, la première étape.
  const current = stats?.stage
  const shown = current?.stage ?? stage
  return (
    <main className="screen">
      <header className="home-top">
        <div>
          <span className="eyebrow">Dímelo</span>
          <h1>¡Hola!</h1>
          <p className="muted">{stats ? `Ta session du jour : environ ${stats.targetMin} minutes.` : 'Chargement de ta progression…'}</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onSettings}>
          Réglages
        </button>
      </header>

      {!persistent && (
        <div className="banner banner-warn" role="alert">
          Stockage indisponible sur ce navigateur : ta progression ne sera pas conservée à la fermeture.
        </div>
      )}

      {failed && (
        <div className="banner banner-warn" role="alert">
          <span>Impossible de lire ta progression.</span>
          <button type="button" className="btn" onClick={onRetry}>
            Réessayer
          </button>
        </div>
      )}

      {updateAvailable && (
        <div className="banner" role="status">
          <span>Une nouvelle version est disponible.</span>
          <button type="button" className="btn" onClick={onUpdate}>
            Mettre à jour
          </button>
        </div>
      )}

      {stats?.backupDue && (
        <div className="banner" role="status">
          <span>Pense à sauvegarder ta progression.</span>
          <button type="button" className="btn" onClick={onSettings}>
            Sauvegarder
          </button>
        </div>
      )}

      <section className="postcard">
        <span className="eyebrow">Étape {shown.order}</span>
        <h2>
          {shown.city} — <span lang="es">{shown.title}</span>
        </h2>
        <p>{shown.theme}</p>
        {current && current.state === 'open' && !current.sceneAvailable && (
          <p className="postcard-progress">
            {current.readyCount} mots sur {current.itemCount} bien installés. La scène s’ouvre à 70 %.
          </p>
        )}
        {current?.sceneAvailable && (
          <button type="button" className="btn btn-postcard" onClick={onScene}>
            Jouer la scène de l’étape
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-postcard-link" onClick={onMap}>
          Carte du voyage
        </button>
      </section>

      <section className="stats" aria-label="Statistiques">
        <div className="stat">
          <strong>{stats ? stats.due : '…'}</strong>
          <span>à réviser</span>
        </div>
        <div className="stat">
          <strong>{stats ? stats.introduced : '…'}</strong>
          <span>mots vus</span>
        </div>
        <div className="stat">
          <strong>{stats ? stats.mastered : '…'}</strong>
          <span>maîtrisés</span>
        </div>
      </section>

      {stats !== null && stats.streak > 0 && <p className="streak">Série : {days(stats.streak)} d’affilée</p>}

      <button type="button" className="btn btn-primary btn-block" onClick={onStart} disabled={stats === null}>
        {stats?.resumable ? 'Reprendre la session' : 'Commencer la session'}
      </button>
    </main>
  )
}
