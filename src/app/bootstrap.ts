import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { createEngine, type Engine } from './engine'

export async function createAppEngine(): Promise<Engine> {
  const srs = await createSrs()
  return createEngine({ content: loadContent(), repo: createRepo(openDb()), srs })
}
