import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import type { Engine, Settings } from '../../app/engine'
import { backupFileName, BackupError, parseBackup, type Backup } from '../../storage/backup'
import type { TargetMin } from '../../storage/db'
import { downloadText } from '../download'

interface Props {
  engine: Engine
  onBack: () => void
  now?: () => Date
  /** Téléchargement du fichier de sauvegarde (injectable pour les tests). */
  download?: (fileName: string, text: string) => void
}

const DURATIONS: TargetMin[] = [10, 12, 15]
const currentDate = () => new Date()
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

export function SettingsScreen({ engine, onBack, now = currentDate, download = downloadText }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [candidate, setCandidate] = useState<Backup | null>(null)

  const reload = useCallback(
    () => engine.getSettings().then(setSettings, () => setError('Impossible de lire les réglages.')),
    [engine],
  )
  useEffect(() => {
    void reload()
  }, [reload])

  /** Exécute une action ; affiche `success` si elle réussit, `failure` sinon. */
  const attempt = async (work: () => Promise<void>, success: string, failure: string) => {
    try {
      await work()
      await reload()
      setError(null)
      setMessage(success)
    } catch {
      setMessage(null)
      setError(failure)
    }
  }

  const chooseDuration = (targetMin: TargetMin) =>
    attempt(
      () => engine.updateSettings({ targetMin }),
      `Les prochaines sessions dureront environ ${targetMin} minutes.`,
      'Impossible d’enregistrer la durée.',
    )

  const exportBackup = () =>
    attempt(
      async () => {
        const backup = await engine.exportBackup(now())
        download(backupFileName(backup), JSON.stringify(backup))
      },
      'Sauvegarde téléchargée.',
      'Impossible de créer la sauvegarde.',
    )

  const pickFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      setCandidate(parseBackup(await file.text()))
      setMessage(null)
      setError(null)
    } catch (reason) {
      setCandidate(null)
      setError(reason instanceof BackupError ? reason.message : 'Impossible de lire ce fichier.')
    }
  }

  const confirmImport = (backup: Backup) =>
    attempt(
      async () => {
        await engine.importBackup(backup)
        setCandidate(null)
      },
      'Sauvegarde importée : ta progression est restaurée.',
      'L’import a échoué : ta progression actuelle n’a pas été modifiée.',
    )

  return (
    <main className="screen">
      <header className="home-top">
        <h1>Réglages</h1>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Retour
        </button>
      </header>

      <section className="card stack">
        <h2>Durée d’une session</h2>
        <div className="row" role="group" aria-label="Durée d’une session">
          {DURATIONS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              className={settings?.targetMin === minutes ? 'btn btn-primary' : 'btn'}
              aria-pressed={settings?.targetMin === minutes}
              disabled={settings === null}
              onClick={() => void chooseDuration(minutes)}
            >
              {minutes} min
            </button>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h2>Sauvegarde</h2>
        <p className="muted">
          {settings?.lastBackupAt
            ? `Dernière sauvegarde : ${formatDate(settings.lastBackupAt)}.`
            : 'Aucune sauvegarde pour l’instant. Ta progression n’existe que sur ce téléphone.'}
        </p>
        <button type="button" className="btn btn-primary btn-block" onClick={() => void exportBackup()}>
          Télécharger une sauvegarde
        </button>
        <label className="btn btn-block">
          Importer une sauvegarde
          <input type="file" accept="application/json,.json" className="visually-hidden" onChange={(e) => void pickFile(e)} />
        </label>

        {candidate && (
          <div className="banner banner-warn stack-tight" role="alertdialog" aria-label="Confirmer l’import">
            <p>
              Sauvegarde du {formatDate(candidate.exportedAt)} : {plural(candidate.itemStates.length, 'mot')} et{' '}
              {plural(candidate.sessionLogs.length, 'session')}. Elle remplacera toute ta progression actuelle.
            </p>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={() => void confirmImport(candidate)}>
                Remplacer ma progression
              </button>
              <button type="button" className="btn" onClick={() => setCandidate(null)}>
                Annuler
              </button>
            </div>
          </div>
        )}
      </section>

      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
