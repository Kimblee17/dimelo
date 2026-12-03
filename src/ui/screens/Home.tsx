import type { HomeStats } from '../../app/engine'

interface Props {
  stats: HomeStats | null
  /** La lecture de la progression a échoué. */
  failed: boolean
  onRetry: () => void
  onStart: () => void
  onSettings: () => void
  /** Carte du voyage. */
  onMap: () => void
  /** « Mon carnet » : mots importés et ajoutés. */
  onCarnet: () => void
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
}

const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`

export function Home({
  stats,
  failed,
  onRetry,
  onStart,
  onSettings,
  onMap,
  onCarnet,
  onScene,
  onPlacement,
  onSkipPlacement,
  updateAvailable,
  onUpdate,
  persistent,
}: Props) {
  // L'étape en cours vient de la progression : rien n'est affiché avant de la connaître.
  const current = stats?.stage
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

      {stats?.placementOffered && (
        <section className="card stack" aria-labelledby="placement-offer">
          <h2 id="placement-offer">Tu connais déjà un peu d’espagnol ?</h2>
          <p>Un test d’environ 5 minutes range les mots que tu connais déjà et ouvre les étapes que tu maîtrises.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={onPlacement}>
            Faire le test
          </button>
          <button type="button" className="btn btn-ghost" onClick={onSkipPlacement}>
            Non merci, je commence à Madrid
          </button>
        </section>
      )}

      {stats?.season2Announce && (
        <section className="card stack" aria-labelledby="saison-2">
          <h2 id="saison-2">Saison 2 : la nouvelle vie</h2>
          <p>
            Ton voyage est fini, tu reviens vivre en Espagne. Dix nouvelles étapes pour viser le B1 : imparfait, futur,
            conditionnel, subjonctif et donner ton avis.
          </p>
        </section>
      )}

      <section className="postcard">
        {current ? (
          <>
            <span className="eyebrow">Étape {current.stage.order}</span>
            <h2>
              {current.stage.city} — <span lang="es">{current.stage.title}</span>
            </h2>
            <p>{current.stage.theme}</p>
          </>
        ) : (
          <p>Chargement de ton voyage…</p>
        )}
        {current && current.state === 'open' && !current.sceneAvailable && (
          <p className="postcard-progress">
            {current.readyCount} mots sur {current.itemCount} bien installés. La scène s’ouvre à 70 %.
          </p>
        )}
        {current?.state === 'done' && (
          <p className="postcard-progress">
            {stats?.journeyDone
              ? 'Voyage terminé, ¡enhorabuena ! Tes révisions continuent chaque jour.'
              : 'Étape réussie. La suite du voyage arrive bientôt.'}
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

      {stats && (
        <section className="levels" aria-label="Niveau">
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
        </section>
      )}

      <button type="button" className="btn btn-block" onClick={onCarnet}>
        Mon carnet
      </button>

      {stats !== null && stats.streak > 0 && <p className="streak">Série : {days(stats.streak)} d’affilée</p>}

      <button type="button" className="btn btn-primary btn-block" onClick={onStart} disabled={stats === null}>
        {stats?.resumable ? 'Reprendre la session' : 'Commencer la session'}
      </button>
    </main>
  )
}
