import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { openStorage } from '../storage/open'
import { createRepo } from '../storage/repo'
import { createEngine, type Engine } from './engine'

export interface AppStart {
  engine: Engine
  /** Faux si la progression n'est gardée qu'en mémoire (IndexedDB indisponible). */
  persistent: boolean
}

export async function createAppEngine(): Promise<AppStart> {
  // Demande un stockage persistant (absent de jsdom et de certains navigateurs).
  void navigator.storage?.persist?.().catch(() => false)
  const srs = await createSrs()
  const { db, persistent } = await openStorage(
    () => openDb(),
    async () => {
      // Chargé seulement en cas de besoin : une implémentation d'IndexedDB en mémoire.
      const { indexedDB, IDBKeyRange } = await import('fake-indexeddb')
      return openDb('dimelo-memoire', { indexedDB, IDBKeyRange })
    },
  )
  return { engine: createEngine({ content: loadContent(), repo: createRepo(db), srs }), persistent }
}
