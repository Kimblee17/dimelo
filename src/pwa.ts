import { registerSW } from 'virtual:pwa-register'

type Listener = (available: boolean) => void

let available = false
const listeners = new Set<Listener>()

// La nouvelle version n'est jamais appliquée d'office : l'accueil propose de l'installer.
const updateServiceWorker = registerSW({
  onNeedRefresh() {
    available = true
    for (const listener of listeners) listener(true)
  },
})

export function onUpdateAvailable(listener: Listener): () => void {
  listeners.add(listener)
  listener(available)
  return () => {
    listeners.delete(listener)
  }
}

export function applyUpdate(): void {
  void updateServiceWorker(true)
}
