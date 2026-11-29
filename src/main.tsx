import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createAppEngine, type AppStart } from './app/bootstrap'
import { applyUpdate, onUpdateAvailable } from './pwa'
import { createSpeech } from './speech'
import { App } from './ui/App'
import './ui/theme.css'

const speech = createSpeech()
// Précharge les voix (Chrome les charge après coup) : elles seront prêtes à la première lecture.
void speech.speaker.ready()

function Root() {
  const [start, setStart] = useState<AppStart | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    createAppEngine().then(setStart, (reason: unknown) => setError(String(reason)))
  }, [])
  useEffect(() => onUpdateAvailable(setUpdateAvailable), [])

  if (error) {
    return (
      <main className="screen">
        <p>Impossible de démarrer l’application : {error}</p>
      </main>
    )
  }
  if (!start) {
    return (
      <main className="screen">
        <p className="muted">Chargement…</p>
      </main>
    )
  }
  return (
    <App
      engine={start.engine}
      persistent={start.persistent}
      updateAvailable={updateAvailable}
      onUpdate={applyUpdate}
      speech={speech}
    />
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
