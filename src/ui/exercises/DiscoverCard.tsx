import { useEffect } from 'react'
import { fillBlank } from '../../content/fill'
import type { Item } from '../../content/types'

interface Props {
  item: Item
  onDone: () => void
  /** Prononce un texte espagnol ; absent si l'audio est désactivé ou sans voix es-ES. */
  say?: (text: string) => void
}

export function DiscoverCard({ item, onDone, say }: Props) {
  const example = item.cloze?.[0]

  // La fiche fait entendre le mot dès son affichage (spec § 3), ou dès que l'audio est prêt.
  const canSay = say !== undefined
  useEffect(() => {
    if (canSay) say(item.es)
  }, [item.id, canSay])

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
      {say && (
        <button type="button" className="btn btn-block" onClick={() => say(item.es)}>
          Écouter
        </button>
      )}
      <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
        Je l’ai dit, continuer
      </button>
    </section>
  )
}
