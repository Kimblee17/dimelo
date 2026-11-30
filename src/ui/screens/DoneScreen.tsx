import type { SessionSummary, SummaryItem } from '../../app/engine'
import { scoreText } from '../challenges/ChallengeStep'

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

function WordList({ title, items }: { title: string; items: SummaryItem[] }) {
  if (items.length === 0) return null
  return (
    <section className="stack-tight">
      <h2>{title}</h2>
      <ul className="word-list">
        {items.map((item) => (
          <li key={item.itemId}>
            <span lang="es">{item.es}</span>
            <span className="muted">{item.fr}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function DoneScreen({ summary, onHome }: { summary: SessionSummary; onHome: () => void }) {
  const percent = Math.round(summary.successRate * 100)
  const minutes = Math.max(1, Math.round(summary.activeMs / 60_000))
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
        <p className="muted">
          {minutes} min d’entraînement · Série : {plural(summary.streak, 'jour')}
        </p>
        {summary.challenge && (
          <p>
            Défi du jour : {summary.challenge.label} — {scoreText(summary.challenge.kind, summary.challenge.score)}
          </p>
        )}
        <p>
          {summary.dueTomorrow > 0
            ? `D’ici demain soir : ${plural(summary.dueTomorrow, 'mot')} à réviser.`
            : 'Rien à réviser d’ici demain soir.'}
        </p>
        <WordList title="À revoir" items={summary.toReview} />
        <WordList title="Réussis" items={summary.succeeded} />
        <p className="muted">¡Hasta mañana!</p>
        <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onHome}>
          Retour à l’accueil
        </button>
      </section>
    </main>
  )
}
