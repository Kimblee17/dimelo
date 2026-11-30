import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import type { Engine, Settings } from '../../app/engine'
import { backupFileName, BackupError, parseBackup, type Backup } from '../../storage/backup'
import type { TargetMin, TtsRate } from '../../storage/db'
import { NO_SPEECH, type Speech } from '../../speech'
import { downloadText } from '../download'

interface Props {
  engine: Engine
  onBack: () => void
  /** Refaire le test de positionnement. */
  onPlacement?: () => void
  /** Reconnaissance et synthèse vocales (absentes par défaut). */
  speech?: Speech
  now?: () => Date
  /** Téléchargement du fichier de sauvegarde (injectable pour les tests). */
  download?: (fileName: string, text: string) => void
}

const DURATIONS: TargetMin[] = [10, 12, 15]
const RATES: { rate: TtsRate; label: string }[] = [
  { rate: 0.7, label: 'Lente' },
  { rate: 0.9, label: 'Normale' },
  { rate: 1.1, label: 'Rapide' },
]
/** Phrase lue pour essayer une vitesse. */
const SAMPLE = '¡Hola! ¿Qué tal?'
const currentDate = () => new Date()
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

export function SettingsScreen({ engine, onBack, onPlacement, speech = NO_SPEECH, now = currentDate, download = downloadText }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [candidate, setCandidate] = useState<Backup | null>(null)
  /** Une voix es-ES est-elle disponible ? null tant qu'on ne sait pas. */
  const [voiceReady, setVoiceReady] = useState<boolean | null>(null)
  const canListen = speech.recognizer.supported

  useEffect(() => {
    let active = true
    speech.speaker
      .ready()
      .then((ready) => {
        if (active) setVoiceReady(ready)
      })
      .catch(() => {
        if (active) setVoiceReady(false)
      })
    return () => {
      active = false
    }
  }, [speech])

  // En quittant l'écran, l'exemple en cours de lecture s'arrête.
  useEffect(() => () => speech.speaker.cancel(), [speech])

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

  const toggleVoice = (voice: boolean) =>
    attempt(
      () => engine.updateSettings({ voice }),
      voice ? 'Tu pourras répondre à voix haute.' : 'Tu répondras au clavier.',
      'Impossible d’enregistrer ce réglage.',
    )

  const toggleAudio = (audio: boolean) =>
    attempt(
      () => engine.updateSettings({ audio }),
      audio ? 'Les réponses seront lues à voix haute.' : 'Les réponses ne seront plus lues.',
      'Impossible d’enregistrer ce réglage.',
    )

  const chooseRate = (ttsRate: TtsRate) =>
    attempt(
      async () => {
        await engine.updateSettings({ ttsRate })
        speech.speaker.speak(SAMPLE, ttsRate)
      },
      'Vitesse de la voix enregistrée.',
      'Impossible d’enregistrer ce réglage.',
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
        <h2>Voix</h2>
        <label className="toggle">
          <input
            type="checkbox"
            checked={canListen && (settings?.voice ?? false)}
            disabled={settings === null || !canListen}
            onChange={(event) => void toggleVoice(event.target.checked)}
          />
          Répondre à voix haute
        </label>
        {!canListen && <p className="muted">Ce navigateur ne permet pas de dicter tes réponses. Sur Android, utilise Chrome.</p>}
        <label className="toggle">
          <input
            type="checkbox"
            checked={voiceReady === true && (settings?.audio ?? false)}
            disabled={settings === null || voiceReady !== true}
            onChange={(event) => void toggleAudio(event.target.checked)}
          />
          Écouter les réponses
        </label>
        {voiceReady === false && (
          <p className="muted">
            Aucune voix espagnole (Espagne) sur cet appareil. Sur Android, ajoute-la dans les réglages de synthèse vocale, puis
            relance l’app.
          </p>
        )}
        {voiceReady === true && settings?.audio && (
          <div className="row" role="group" aria-label="Vitesse de la voix">
            {RATES.map(({ rate, label }) => (
              <button
                key={rate}
                type="button"
                className={settings.ttsRate === rate ? 'btn btn-primary' : 'btn'}
                aria-pressed={settings.ttsRate === rate}
                onClick={() => void chooseRate(rate)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </section>

      {onPlacement && (
        <section className="card stack">
          <h2>Test de positionnement</h2>
          <p className="muted">Il ne porte que sur les mots que tu n’as pas encore vus.</p>
          <button type="button" className="btn btn-block" onClick={onPlacement}>
            Refaire le test
          </button>
        </section>
      )}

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
