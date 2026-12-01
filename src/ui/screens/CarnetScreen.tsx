import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { CarnetEntry, Engine } from '../../app/engine'
import { clozeFrom, exampleOf, type UserItemInput } from '../../content/carnet'
import { normalizeEs } from '../../content/normalize'
import type { Level } from '../../content/types'

interface Props {
  engine: Engine
  onBack: () => void
}

type Filter = 'all' | CarnetEntry['status']

const FILTERS: { filter: Filter; label: string }[] = [
  { filter: 'all', label: 'Tous' },
  { filter: 'new', label: 'Nouveaux' },
  { filter: 'learning', label: 'En cours' },
  { filter: 'mastered', label: 'Acquis' },
  { filter: 'hidden', label: 'De côté' },
]

const STATUS_LABEL: Record<CarnetEntry['status'], string> = {
  new: 'nouveau',
  learning: 'en cours',
  mastered: 'acquis',
  hidden: 'mis de côté',
}

/** Nombre de mots affichés d'un coup : la liste complète en compte près d'un millier. */
const PAGE = 40

const plain = (value: string) => normalizeEs(value).normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Formulaire : `editing` absent pour un ajout, sinon le mot modifié. */
type FormState = { editing?: CarnetEntry; es: string; fr: string; example: string; tag: string; level: Level }

const emptyForm = (): FormState => ({ es: '', fr: '', example: '', tag: '', level: 'A2' })

function formOf(entry: CarnetEntry): FormState {
  return {
    editing: entry,
    es: entry.item.es,
    fr: entry.item.fr,
    example: exampleOf(entry.item) ?? '',
    tag: entry.item.tags[0] ?? '',
    level: entry.item.level,
  }
}

export function CarnetScreen({ engine, onBack }: Props) {
  const [entries, setEntries] = useState<CarnetEntry[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [shown, setShown] = useState(PAGE)
  const [form, setForm] = useState<FormState | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const reload = () =>
    engine.carnet().then(
      (value) => setEntries(value),
      () => setFailed(true),
    )

  useEffect(() => {
    let active = true
    engine.carnet().then(
      (value) => {
        if (active) setEntries(value)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [engine])

  const visible = useMemo(() => {
    if (!entries) return []
    const q = plain(query)
    return entries.filter(
      (entry) =>
        (filter === 'all' ? entry.status !== 'hidden' : entry.status === filter) &&
        (q === '' || plain(entry.item.es).includes(q) || plain(entry.item.fr).includes(q)),
    )
  }, [entries, query, filter])

  const mine = entries?.filter((entry) => entry.mine).length ?? 0

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    const input: UserItemInput = {
      es: form.es,
      fr: form.fr,
      tag: form.tag || undefined,
      level: form.level,
      example: form.example || undefined,
    }
    try {
      if (form.editing) await engine.updateUserItem(form.editing.item.id, input)
      else await engine.addUserItem(input, new Date())
      setNotice(form.editing ? `« ${form.es.trim()} » est modifié.` : `« ${form.es.trim()} » est ajouté à ton carnet.`)
      setForm(null)
      setError(null)
      await reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Enregistrement impossible.')
    }
  }

  async function remove() {
    if (!form?.editing) return
    try {
      await engine.deleteUserItem(form.editing.item.id)
      setNotice(`« ${form.editing.item.es} » est supprimé.`)
      setForm(null)
      await reload()
    } catch {
      setError('Suppression impossible.')
    }
  }

  async function toggleHidden(entry: CarnetEntry) {
    try {
      await engine.setHidden(entry.item.id, entry.status !== 'hidden', new Date())
      await reload()
    } catch {
      setError('Modification impossible.')
    }
  }

  const exampleMissesWord = form !== null && form.example.trim() !== '' && form.es.trim() !== '' && !clozeFrom(form.example, form.es)

  if (form) {
    return (
      <main className="screen">
        <header className="home-top">
          <h1>{form.editing ? 'Modifier un mot' : 'Ajouter un mot'}</h1>
          <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>
            Annuler
          </button>
        </header>
        <form className="card stack" onSubmit={(event) => void save(event)}>
          <label className="field">
            <span>En espagnol</span>
            <input className="answer-input" lang="es" value={form.es} onChange={(e) => setForm({ ...form, es: e.target.value })} required />
          </label>
          <label className="field">
            <span>En français</span>
            <input className="answer-input" value={form.fr} onChange={(e) => setForm({ ...form, fr: e.target.value })} required />
          </label>
          <label className="field">
            <span>
              Phrase d’exemple <span className="muted">(facultatif)</span>
            </span>
            <input
              className="answer-input"
              lang="es"
              value={form.example}
              onChange={(e) => setForm({ ...form, example: e.target.value })}
            />
          </label>
          <p className="muted field-help">
            {exampleMissesWord
              ? 'La phrase ne contient pas le mot : il sera seulement révisé en traduction.'
              : 'Si la phrase contient le mot, il sera aussi révisé en phrase à trous.'}
          </p>
          <label className="field">
            <span>
              Thème <span className="muted">(facultatif)</span>
            </span>
            <input className="answer-input" value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} />
          </label>
          <div className="row" role="group" aria-label="Niveau">
            {(['A1', 'A2'] as const).map((level) => (
              <button
                key={level}
                type="button"
                className={form.level === level ? 'btn btn-primary' : 'btn'}
                aria-pressed={form.level === level}
                onClick={() => setForm({ ...form, level })}
              >
                {level}
              </button>
            ))}
          </div>
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-block">
            Enregistrer
          </button>
          {form.editing &&
            (confirmDelete ? (
              <button type="button" className="btn btn-block btn-danger" onClick={() => void remove()}>
                Confirmer : supprimer le mot et sa progression
              </button>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>
                Supprimer ce mot
              </button>
            ))}
        </form>
      </main>
    )
  }

  return (
    <main className="screen">
      <header className="home-top">
        <div>
          <h1>Mon carnet</h1>
          <p className="muted">
            {entries ? `${entries.length} mots, dont ${mine} ajouté${mine > 1 ? 's' : ''} par toi.` : 'Chargement…'}
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Retour
        </button>
      </header>

      {failed && (
        <p className="notice notice-error" role="alert">
          Impossible de lire ton carnet.
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <button
        type="button"
        className="btn btn-primary btn-block"
        onClick={() => {
          setForm(emptyForm())
          setConfirmDelete(false)
          setError(null)
          setNotice(null)
        }}
      >
        Ajouter un mot
      </button>

      <input
        className="answer-input"
        type="search"
        aria-label="Chercher un mot"
        placeholder="Chercher (espagnol ou français)"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setShown(PAGE)
        }}
      />
      <div className="chips" role="group" aria-label="Filtrer">
        {FILTERS.map(({ filter: value, label }) => (
          <button
            key={value}
            type="button"
            className={filter === value ? 'chip chip-on' : 'chip'}
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value)
              setShown(PAGE)
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {entries && visible.length === 0 && <p className="muted">Aucun mot ici.</p>}
      <ul className="carnet-list">
        {visible.slice(0, shown).map((entry) => (
          <li key={entry.item.id}>
            <div>
              <span lang="es" className="carnet-es">
                {entry.item.es}
              </span>
              <span className="muted">{entry.item.fr}</span>
              <span className={`carnet-status carnet-${entry.status}`}>
                {STATUS_LABEL[entry.status]}
                {entry.mine && ' · à moi'}
              </span>
            </div>
            {entry.mine ? (
              <button
                type="button"
                className="btn"
                aria-label={`Modifier ${entry.item.es}`}
                onClick={() => {
                  setForm(formOf(entry))
                  setConfirmDelete(false)
                  setError(null)
                  setNotice(null)
                }}
              >
                Modifier
              </button>
            ) : (
              <button
                type="button"
                className="btn"
                aria-label={entry.status === 'hidden' ? `Reprendre ${entry.item.es}` : `Mettre de côté ${entry.item.es}`}
                onClick={() => void toggleHidden(entry)}
              >
                {entry.status === 'hidden' ? 'Reprendre' : 'De côté'}
              </button>
            )}
          </li>
        ))}
      </ul>
      {visible.length > shown && (
        <button type="button" className="btn btn-ghost" onClick={() => setShown(shown + PAGE)}>
          Afficher plus ({visible.length - shown} restants)
        </button>
      )}
    </main>
  )
}
