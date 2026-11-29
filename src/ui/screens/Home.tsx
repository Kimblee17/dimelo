import type { HomeStats } from '../../app/engine'
import type { Stage } from '../../content/types'

interface Props {
  stage: Stage
  stats: HomeStats | null
  targetMin: number
  onStart: () => void
  updateAvailable: boolean
  onUpdate: () => void
}

export function Home({ stage, stats, targetMin, onStart, updateAvailable, onUpdate }: Props) {
  return (
    <main className="screen">
      <header>
        <span className="eyebrow">Dímelo</span>
        <h1>¡Hola!</h1>
        <p className="muted">Ta session du jour : environ {targetMin} minutes.</p>
      </header>

      {updateAvailable && (
        <div className="banner" role="status">
          <span>Une nouvelle version est disponible.</span>
          <button type="button" className="btn" onClick={onUpdate}>
            Mettre à jour
          </button>
        </div>
      )}

      <section className="postcard">
        <span className="eyebrow">Étape {stage.order}</span>
        <h2>
          {stage.city} — {stage.title}
        </h2>
        <p>{stage.theme}</p>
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

      <button type="button" className="btn btn-primary btn-block" onClick={onStart} disabled={stats === null}>
        Commencer la session
      </button>
    </main>
  )
}
