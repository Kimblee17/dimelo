import type { SessionSummary } from '../../app/engine'

export function DoneScreen({ summary, onHome }: { summary: SessionSummary; onHome: () => void }) {
  const percent = Math.round(summary.successRate * 100)
  const minutes = Math.max(1, Math.round(summary.durationMs / 60_000))
  return (
    <main className="screen">
      <section className="card stack">
        <span className="eyebrow">Bilan</span>
        <h1>Session terminée</h1>
        <div className="stats">
          <div className="stat">
            <strong>{summary.done}</strong>
            <span>exercices</span>
          </div>
          <div className="stat">
            <strong>{percent} %</strong>
            <span>de réussite</span>
          </div>
          <div className="stat">
            <strong>{summary.newCount}</strong>
            <span>nouveaux mots</span>
          </div>
        </div>
        <p className="muted">{minutes} min d’entraînement. ¡Hasta mañana!</p>
        <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onHome}>
          Retour à l’accueil
        </button>
      </section>
    </main>
  )
}
