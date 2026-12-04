import { useEffect, useState } from 'react'
import type { SessionSummary, SummaryItem, SummaryStage } from '../../app/engine'
import { scoreText } from '../challenges/ChallengeStep'
import { Icon } from '../components/Icon'

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** Liste de mots repliée : le détail du bilan vient après ce qui a avancé (spec redesign § 5.3). */
function WordList({ title, items }: { title: string; items: SummaryItem[] }) {
  if (items.length === 0) return null
  return (
    <details className="word-details">
      <summary>
        <span>
          {title} ({items.length})
        </span>
        <Icon name="chevronDown" size={20} />
      </summary>
      <ul className="word-list">
        {items.map((item) => (
          <li key={item.itemId}>
            <span lang="es">{item.es}</span>
            <span className="muted">{item.fr}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Barre de l'étape, qui glisse de la progression d'avant la session à celle d'après. */
function StageProgress({ stage }: { stage: SummaryStage }) {
  const ratio = (ready: number) => (stage.itemCount > 0 ? (ready / stage.itemCount) * 100 : 0)
  const [width, setWidth] = useState(ratio(stage.readyBefore ?? stage.readyAfter))
  useEffect(() => {
    // Une image plus tard : le navigateur a dessiné la valeur de départ, la transition peut jouer.
    const frame = requestAnimationFrame(() => setWidth(ratio(stage.readyAfter)))
    return () => cancelAnimationFrame(frame)
  }, [stage.readyAfter])
  const gain = stage.readyBefore === undefined ? 0 : stage.readyAfter - stage.readyBefore
  return (
    <div className="done-stage">
      <span className="eyebrow">
        Étape {stage.order} · {stage.city}
      </span>
      <div
        className="stage-bar"
        role="progressbar"
        aria-label="Mots bien installés"
        aria-valuemin={0}
        aria-valuemax={stage.itemCount}
        aria-valuenow={stage.readyAfter}
      >
        <div className="stage-bar-grow" style={{ width: `${width}%` }} />
      </div>
      <p className={gain > 0 ? 'done-gain' : 'muted'}>
        {gain > 0 ? `+${plural(gain, 'mot')} bien installé${gain > 1 ? 's' : ''}` : `${plural(stage.readyAfter, 'mot')} sur ${stage.itemCount} bien installé${stage.readyAfter > 1 ? 's' : ''}`}
        {stage.sceneAvailable ? ' · la scène est prête' : ''}
      </p>
    </div>
  )
}

export function DoneScreen({ summary, onHome }: { summary: SessionSummary; onHome: () => void }) {
  const percent = Math.round(summary.successRate * 100)
  const minutes = Math.max(1, Math.round(summary.activeMs / 60_000))
  return (
    <main className="screen done">
      <h1 className="visually-hidden">Session terminée</h1>
      <section className="done-hero" aria-label="Ce qui a avancé">
        <Icon name="flame" size={56} className="done-flame" />
        <p className="done-streak">{summary.streak > 1 ? `${summary.streak} jours d’affilée` : 'Série lancée'}</p>
        <p className="muted">
          {plural(summary.done, 'exercice')} · {percent} % de réussite · {minutes} min
          {summary.newCount > 0 && ` · ${summary.newCount} ${summary.newCount > 1 ? 'nouveaux mots' : 'nouveau mot'}`}
        </p>
        <StageProgress stage={summary.stage} />
        {summary.challenge && (
          <p>
            Défi du jour : {summary.challenge.label} — {scoreText(summary.challenge.kind, summary.challenge.score)}
          </p>
        )}
      </section>

      <section className="done-detail stack" aria-label="Détail">
        <p className="muted">
          {summary.dueTomorrow > 0
            ? `D’ici demain soir : ${plural(summary.dueTomorrow, 'mot')} à réviser.`
            : 'Rien à réviser d’ici demain soir.'}
        </p>
        <WordList title="À revoir" items={summary.toReview} />
        <WordList title="Réussis" items={summary.succeeded} />
      </section>

      <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onHome}>
        ¡Hasta mañana!
      </button>
    </main>
  )
}
