import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createAppEngine } from './app/bootstrap'
import type { Engine } from './app/engine'
import { applyUpdate, onUpdateAvailable } from './pwa'
import { App } from './ui/App'
import './ui/theme.css'

function Root() {
  const [engine, setEngine] = useState<Engine | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    createAppEngine().then(setEngine, (reason: unknown) => setError(String(reason)))
  }, [])
  useEffect(() => onUpdateAvailable(setUpdateAvailable), [])

  if (error) {
    return (
      <main className="screen">
        <p>Impossible de démarrer l’application : {error}</p>
      </main>
    )
  }
  if (!engine) {
    return (
      <main className="screen">
        <p className="muted">Chargement…</p>
      </main>
    )
  }
  return <App engine={engine} updateAvailable={updateAvailable} onUpdate={applyUpdate} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
