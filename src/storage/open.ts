import type { DimeloDb } from './db'

export interface OpenedStorage {
  db: DimeloDb
  /** Faux si IndexedDB est indisponible : la progression ne survivra pas à la fermeture de l'app. */
  persistent: boolean
}

/**
 * Ouvre la base IndexedDB ; si c'est impossible (navigation privée, stockage bloqué),
 * se replie sur une base en mémoire pour que l'app reste utilisable (spec § 12).
 */
export async function openStorage(primary: () => DimeloDb, inMemory: () => Promise<DimeloDb>): Promise<OpenedStorage> {
  const db = primary()
  try {
    await db.open()
    return { db, persistent: true }
  } catch (cause) {
    console.error('Stockage indisponible, repli en mémoire :', cause)
    db.close()
    const memory = await inMemory()
    await memory.open()
    return { db: memory, persistent: false }
  }
}
