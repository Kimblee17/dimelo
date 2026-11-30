import { useEffect } from 'react'
import { fillBlank } from '../../content/fill'
import type { Item, Verb } from '../../content/types'
import { PERSONS, TENSE_LABELS } from '../../content/verbs'

interface Props {
  item: Item
  onDone: () => void
  /** Prononce un texte espagnol ; absent si l'audio est désactivé ou sans voix es-ES. */
  say?: (text: string) => void
  /** Verbe d'un item de conjugaison : la fiche montre sa conjugaison au temps de l'item. */
  verb?: Verb
}

export function DiscoverCard({ item, onDone, say, verb }: Props) {
  const example = item.cloze?.[0]
  const forms = item.verb && verb ? verb.forms[item.verb.tense] : undefined
  // Pour un verbe, on entend les 6 formes à la suite.
  const spoken = forms ? forms.join(', ') : item.es

  // La fiche fait entendre le mot dès son affichage (spec § 3), ou dès que l'audio est prêt.
  const canSay = say !== undefined
  useEffect(() => {
    if (canSay) say(spoken)
  }, [item.id, canSay])

  return (
    <section className="card stack">
      <span className="eyebrow">{forms ? 'Nouveau verbe' : 'Nouveau'}</span>
      <p className="prompt">{forms && verb ? verb.fr : item.fr}</p>
      <p className="spanish" lang="es">
        {item.es}
      </p>
      {forms && item.verb && (
        <table className="conj-table">
          <caption>{TENSE_LABELS[item.verb.tense]}</caption>
          <tbody>
            {forms.map((form, person) => (
              <tr key={person}>
                <th scope="row" lang="es">
                  {PERSONS[person].label}
                </th>
                <td lang="es">{form}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {example && (
        <p>
          <span lang="es">{fillBlank(example.es, example.answer)}</span>
          <br />
          <span className="muted">{example.fr}</span>
        </p>
      )}
      <p className="muted">Dis-le à voix haute deux ou trois fois, puis continue.</p>
      {say && (
        <button type="button" className="btn btn-block" onClick={() => say(spoken)}>
          Écouter
        </button>
      )}
      <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
        Je l’ai dit, continuer
      </button>
    </section>
  )
}
