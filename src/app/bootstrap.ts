import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { createEngine, type Engine } from './engine'

export async function createAppEngine(): Promise<Engine> {
  // Demande un stockage persistant (absent de jsdom et de certains navigateurs).
  void navigator.storage?.persist?.()
  const srs = await createSrs()
  return createEngine({ content: loadContent(), repo: createRepo(openDb()), srs })
}
