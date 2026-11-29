import { fillBlank } from '../../content/fill'
import type { Item } from '../../content/types'

export function DiscoverCard({ item, onDone }: { item: Item; onDone: () => void }) {
  const example = item.cloze?.[0]
  return (
    <section className="card stack">
      <span className="eyebrow">Nouveau</span>
      <p className="prompt">{item.fr}</p>
      <p className="spanish" lang="es">
        {item.es}
      </p>
      {example && (
        <p>
          <span lang="es">{fillBlank(example.es, example.answer)}</span>
          <br />
          <span className="muted">{example.fr}</span>
        </p>
      )}
      <p className="muted">Dis-le à voix haute deux ou trois fois, puis continue.</p>
      <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
        Je l’ai dit, continuer
      </button>
    </section>
  )
}
